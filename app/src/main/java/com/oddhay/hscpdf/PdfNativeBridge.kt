package com.oddhay.hscpdf

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

/**
 * Native Kotlin Bridge exposed to the WebView as `window.AndroidPdfBridge`.
 * Stores independent PDF copies in `context.filesDir/pdfs/` and launches
 * Google Drive PDF Viewer or any installed Android PDF reader via FileProvider + Intent.ACTION_VIEW.
 */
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

    @JavascriptInterface
    fun openPdfNative(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            // Copy to a cleanly named temp file in cache so Google Drive / PDF Viewer shows the real Bengali/English title!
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
                    val chooser = Intent.createChooser(viewIntent, "পিডিএফ ওপেন করুন")
                    activity.startActivity(chooser)
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(
                        activity,
                        "ফোনে কোনো PDF Reader (যেমন Google Drive) পাওয়া যায়নি।",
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
                    // Ignore if no handler found
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }
}
