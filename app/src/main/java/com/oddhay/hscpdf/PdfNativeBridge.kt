package com.oddhay.hscpdf

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream

class PdfNativeBridge(private val activity: Activity) {

    private val pdfVaultDir: File by lazy {
        File(activity.filesDir, "pdfs").apply { if (!exists()) mkdirs() }
    }

    private val openCacheDir: File by lazy {
        File(activity.cacheDir, "open_pdfs").apply { if (!exists()) mkdirs() }
    }

    private val tempBackupFile: File
        get() = File(activity.cacheDir, "oddhay_backup_export.tmp")

    private fun safeId(rawId: String): String {
        return rawId.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
    }

    private fun safeFileName(rawName: String, defaultExt: String = ".pdf"): String {
        val cleaned = rawName.trim()
            .replace(Regex("[<>:\"/\\\\|?*\\u0000-\\u001F]"), "_")
            .replace(Regex("\\s+"), "_")
            .take(80)
        val base = if (cleaned.isEmpty()) "oddhay_file" else cleaned
        return if (base.lowercase().endsWith(defaultExt)) base else "$base$defaultExt"
    }

    private fun vaultFileFor(id: String): File {
        return File(pdfVaultDir, "${safeId(id)}.pdf")
    }

    /**
     * Prepares a namespaced pretty-named copy in cacheDir/open_pdfs/<safeId>/<prettyName>
     * ONLY when sharing or opening in external apps (Google Drive / Share sheet),
     * and prunes older cached subdirectories so cache never grows unbounded.
     */
    private fun prepareExternalCopy(id: String, source: File, displayFileName: String): File {
        val idKey = safeId(id)
        val cutoff = System.currentTimeMillis() - 24L * 60L * 60L * 1000L
        try {
            openCacheDir.listFiles()?.forEach { child ->
                if (child.name != idKey && child.lastModified() < cutoff) {
                    child.deleteRecursively()
                }
            }
        } catch (_: Exception) {
        }
        val subDir = File(openCacheDir, idKey).apply { if (!exists()) mkdirs() }
        val prettyFile = File(subDir, safeFileName(displayFileName, ".pdf"))
        if (!prettyFile.exists() || prettyFile.length() != source.length() || prettyFile.lastModified() < source.lastModified()) {
            source.copyTo(prettyFile, overwrite = true)
        }
        return prettyFile
    }

    private fun runOnActiveUiThread(block: () -> Unit) {
        activity.runOnUiThread {
            if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
            try {
                block()
            } catch (_: Exception) {
            }
        }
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
            val cacheSubDir = File(openCacheDir, safeId(id))
            if (cacheSubDir.exists()) cacheSubDir.deleteRecursively()
            if (file.exists()) file.delete() else true
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Chunked JSON backup export into Android's public Downloads folder (MediaStore on API 29+).
     */
    @JavascriptInterface
    fun beginBackupDownload(): Boolean {
        return try {
            val f = tempBackupFile
            if (f.exists()) f.delete()
            f.createNewFile()
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun appendBackupDownloadChunk(utf8Chunk: String): Boolean {
        return try {
            FileOutputStream(tempBackupFile, true).use { fos ->
                fos.write(utf8Chunk.toByteArray(Charsets.UTF_8))
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun finishBackupDownload(rawFileName: String): String {
        val src = tempBackupFile
        if (!src.exists() || src.length() == 0L) return ""
        val fileName = safeFileName(rawFileName, ".json")

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = activity.contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, "application/json")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return ""
                try {
                    val outStream = resolver.openOutputStream(uri)
                    if (outStream == null) {
                        resolver.delete(uri, null, null)
                        return ""
                    }
                    outStream.use { out ->
                        FileInputStream(src).use { inp -> inp.copyTo(out) }
                    }
                    values.clear()
                    values.put(MediaStore.Downloads.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                    fileName
                } catch (e: Exception) {
                    try {
                        resolver.delete(uri, null, null)
                    } catch (_: Exception) {
                    }
                    ""
                }
            } else {
                @Suppress("DEPRECATION")
                val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!downloadsDir.exists()) downloadsDir.mkdirs()
                val outFile = File(downloadsDir, fileName)
                FileInputStream(src).use { inp ->
                    FileOutputStream(outFile).use { out -> inp.copyTo(out) }
                }
                outFile.name
            }
        } catch (_: Exception) {
            ""
        } finally {
            try {
                if (src.exists()) src.delete()
            } catch (_: Exception) {
            }
        }
    }

    /**
     * Launches our native PDFium PdfViewerActivity directly from the vault file (zero file-copy lag!).
     */
    @JavascriptInterface
    fun openPdfInAppReader(id: String, title: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            runOnActiveUiThread {
                val intent = Intent(activity, PdfViewerActivity::class.java).apply {
                    putExtra(PdfViewerActivity.EXTRA_PDF_PATH, source.absolutePath)
                    putExtra(PdfViewerActivity.EXTRA_PDF_TITLE, title)
                }
                activity.startActivity(intent)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun openPdfInGoogleDrive(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = prepareExternalCopy(id, source, displayFileName)
            val uri: Uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                prettyFile
            )

            runOnActiveUiThread {
                val driveIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/pdf")
                    setPackage("com.google.android.apps.docs")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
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

    @JavascriptInterface
    fun openPdfNative(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = prepareExternalCopy(id, source, displayFileName)
            val uri: Uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                prettyFile
            )

            val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            runOnActiveUiThread {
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

    /**
     * Saves a stored vault PDF directly into Android's public Downloads folder via MediaStore.
     */
    @JavascriptInterface
    fun savePdfToDownloads(id: String, displayFileName: String): String {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return ""
        val fileName = safeFileName(displayFileName, ".pdf")

        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = activity.contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return ""
                try {
                    val outStream = resolver.openOutputStream(uri)
                    if (outStream == null) {
                        resolver.delete(uri, null, null)
                        return ""
                    }
                    outStream.use { out ->
                        FileInputStream(source).use { inp -> inp.copyTo(out) }
                    }
                    values.clear()
                    values.put(MediaStore.Downloads.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                    fileName
                } catch (_: Exception) {
                    try {
                        resolver.delete(uri, null, null)
                    } catch (_: Exception) {
                    }
                    ""
                }
            } else {
                @Suppress("DEPRECATION")
                val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!downloadsDir.exists()) downloadsDir.mkdirs()
                val outFile = File(downloadsDir, fileName)
                FileInputStream(source).use { inp ->
                    FileOutputStream(outFile).use { out -> inp.copyTo(out) }
                }
                outFile.name
            }
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun sharePdfNative(id: String, displayFileName: String): Boolean {
        val source = vaultFileFor(id)
        if (!source.exists() || source.length() <= 16L) return false

        return try {
            val prettyFile = prepareExternalCopy(id, source, displayFileName)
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
            runOnActiveUiThread {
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
            val parsed = Uri.parse(url)
            val scheme = parsed.scheme?.lowercase()
            if (scheme != "http" && scheme != "https" && scheme != "mailto") return false
            val intent = Intent(Intent.ACTION_VIEW, parsed)
            runOnActiveUiThread {
                activity.startActivity(intent)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun performHaptic(kind: String) {
        runOnActiveUiThread {
            val constant = when (kind) {
                "tick" -> HapticFeedbackConstants.CLOCK_TICK
                "toggle" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    HapticFeedbackConstants.TOGGLE_ON
                } else {
                    HapticFeedbackConstants.CLOCK_TICK
                }
                "confirm" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.CONFIRM
                } else {
                    HapticFeedbackConstants.VIRTUAL_KEY
                }
                "reject" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.REJECT
                } else {
                    HapticFeedbackConstants.LONG_PRESS
                }
                "sheet-open" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.GESTURE_START
                } else {
                    HapticFeedbackConstants.CLOCK_TICK
                }
                "long-press" -> HapticFeedbackConstants.LONG_PRESS
                else -> HapticFeedbackConstants.KEYBOARD_TAP
            }
            activity.window.decorView.performHapticFeedback(constant)
        }
    }

    @JavascriptInterface
    fun setBackInterceptEnabled(enabled: Boolean) {
        if (activity is MainActivity) {
            activity.setBackInterceptEnabled(enabled)
        }
    }

    @JavascriptInterface
    fun setStatusBarTheme(isDark: Boolean) {
        setStatusBarThemeWithSurface(isDark, if (isDark) "#0D1516" else "#F1FAFB")
    }

    @JavascriptInterface
    fun setStatusBarThemeWithSurface(isDark: Boolean, surfaceHex: String) {
        if (activity is MainActivity) {
            activity.applyThemeSurface(isDark, surfaceHex)
            return
        }
        runOnActiveUiThread {
            val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
            controller.isAppearanceLightStatusBars = !isDark
            controller.isAppearanceLightNavigationBars = !isDark
        }
    }
}
