package com.oddhay.hscpdf

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.io.FileOutputStream

class PdfNativeBridge(private val activity: Activity) {

    private val pdfVaultDir: File by lazy {
        File(activity.filesDir, "pdfs").apply { if (!exists()) mkdirs() }
    }

    private val openCacheDir: File by lazy {
        File(activity.cacheDir, "open_pdfs").apply { if (!exists()) mkdirs() }
    }

    private fun safeId(rawId: String): String {
        return rawId.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
    }

    private fun safeFileName(rawName: String): String {
        val cleaned = rawName.trim()
            .replace(Regex("[<>:\"/\\\\|?*\\u0000-\\u001F]"), "_")
            .replace(Regex("\\s+"), "_")
            .take(80)
        val base = if (cleaned.isEmpty()) "oddhay_document" else cleaned
        return if (base.lowercase().endsWith(".pdf")) base else "$base.pdf"
    }

    private fun vaultFileFor(id: String): File {
        return File(pdfVaultDir, "${safeId(id)}.pdf")
    }

    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @JavascriptInterface
    fun savePdfChunk(id: String, base64Chunk: String, append: Boolean): Boolean {
        return try {
            val bytes = Base64.decode(base64Chunk, Base64.DEFAULT)
            val target = vaultFileFor(id)
            FileOutputStream(target, append).use { fos ->
                fos.write(bytes)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun hasNativePdf(id: String): Boolean {
        val file = vaultFileFor(id)
        return file.exists() && file.length() > 16L
    }

    @JavascriptInterface
    fun deletePdfNative(id: String): Boolean {
        return try {
            val file = vaultFileFor(id)
            if (file.exists()) file.delete() else true
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Launches our continuous-scroll native Kotlin PdfViewerActivity.
     */
    @JavascriptInterface
    fun openPdfInAppReader(id: String, title: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = File(openCacheDir, safeFileName(title))
            source.copyTo(prettyFile, overwrite = true)
            activity.runOnUiThread {
                val intent = Intent(activity, PdfViewerActivity::class.java).apply {
                    putExtra(PdfViewerActivity.EXTRA_PDF_PATH, prettyFile.absolutePath)
                    putExtra(PdfViewerActivity.EXTRA_PDF_TITLE, title)
                }
                activity.startActivity(intent)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Opens the PDF directly in Google Drive PDF Viewer (falls back to chooser if Drive isn't installed).
     */
    @JavascriptInterface
    fun openPdfInGoogleDrive(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = File(openCacheDir, safeFileName(displayFileName))
            source.copyTo(prettyFile, overwrite = true)

            val uri: Uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                prettyFile
            )

            activity.runOnUiThread {
                val driveIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/pdf")
                    setPackage("com.google.android.apps.docs")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    activity.startActivity(driveIntent)
                } catch (_: ActivityNotFoundException) {
                    val fallback = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, "application/pdf")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    try {
                        activity.startActivity(Intent.createChooser(fallback, "পিডিএফ ওপেন করুন"))
                    } catch (_: ActivityNotFoundException) {
                        Toast.makeText(
                            activity,
                            "ফোনে কোনো PDF Reader পাওয়া যায়নি।",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Opens system app chooser so user can pick any installed PDF reader.
     */
    @JavascriptInterface
    fun openPdfNative(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = File(openCacheDir, safeFileName(displayFileName))
            source.copyTo(prettyFile, overwrite = true)

            val uri: Uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                prettyFile
            )

            val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            activity.runOnUiThread {
                try {
                    activity.startActivity(Intent.createChooser(viewIntent, "অন্য অ্যাপে খুলুন"))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(
                        activity,
                        "ফোনে কোনো PDF Reader পাওয়া যায়নি।",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun sharePdfNative(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = File(openCacheDir, safeFileName(displayFileName))
            source.copyTo(prettyFile, overwrite = true)
            val uri: Uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                prettyFile
            )
            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            activity.runOnUiThread {
                activity.startActivity(Intent.createChooser(shareIntent, "পিডিএফ শেয়ার করুন"))
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.runOnUiThread {
                try {
                    activity.startActivity(intent)
                } catch (_: Exception) {
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun setStatusBarTheme(isDark: Boolean) {
        setStatusBarThemeWithSurface(isDark, if (isDark) "#0D1415" else "#F1FAFB")
    }

    @JavascriptInterface
    fun setStatusBarThemeWithSurface(isDark: Boolean, surfaceHex: String) {
        if (activity is MainActivity) {
            activity.applyThemeSurface(isDark, surfaceHex)
            return
        }
        activity.runOnUiThread {
            val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
            controller.isAppearanceLightStatusBars = !isDark
            controller.isAppearanceLightNavigationBars = !isDark
        }
    }
}
