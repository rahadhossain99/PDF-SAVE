package com.oddhay.hscpdf

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.FileInputStream

/**
 * 100% Offline In-App PDF Reader powered by bundled PDF.js + selectable text layer.
 * - Continuous vertical scrolling + Google Drive-style right-edge fast-scroll pill handle
 * - Smooth pinch-to-zoom (1x-5x)
 * - Reliable native Android finger-drag text selection + direct ClipboardManager Copy bridge
 * - 1-tap Google Drive button in top bar as optional external handoff
 */
class PdfViewerActivity : ComponentActivity() {

    companion object {
        const val EXTRA_PDF_PATH = "extra_pdf_path"
        const val EXTRA_PDF_TITLE = "extra_pdf_title"
    }

    private var pdfFile: File? = null
    private var pdfTitle: String = "পিডিএফ রিডার"
    private lateinit var webView: WebView

    private inner class ReaderBridge {
        @JavascriptInterface
        fun copyToClipboard(text: String): Boolean {
            val cleaned = text.trim()
            if (cleaned.isEmpty()) return false
            runOnUiThread {
                try {
                    val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("PDF Text", cleaned))
                    Toast.makeText(this@PdfViewerActivity, "লেখা কপি করা হয়েছে", Toast.LENGTH_SHORT).show()
                } catch (_: Exception) {
                    Toast.makeText(this@PdfViewerActivity, "কপি করা যায়নি", Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        WindowInsetsControllerCompat(window, window.decorView).isAppearanceLightStatusBars = true
        WindowInsetsControllerCompat(window, window.decorView).isAppearanceLightNavigationBars = true

        val path = intent.getStringExtra(EXTRA_PDF_PATH)
        pdfTitle = intent.getStringExtra(EXTRA_PDF_TITLE) ?: "পিডিএফ রিডার"
        val file = if (!path.isNullOrBlank()) File(path) else null
        pdfFile = file

        if (file == null || !file.exists()) {
            Toast.makeText(this, "পিডিএফ ফাইলটি পাওয়া যায়নি।", Toast.LENGTH_SHORT).show()
            finish()
            return
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#E9EEF0"))
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Top Bar (Back · Title · Google Drive)
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#FFFFFF"))
            setPadding(dp(10), dp(9), dp(12), dp(9))
            elevation = dp(2).toFloat()
        }

        val backBtn = TextView(this).apply {
            text = "ফিরুন"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(Color.parseColor("#132022"))
            background = pillDrawable("#EEF3F4", 999f)
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener { finish() }
        }

        val titleText = TextView(this).apply {
            text = pdfTitle
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(Color.parseColor("#132022"))
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
            setPadding(dp(10), 0, dp(10), 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val driveBtn = TextView(this).apply {
            text = "Google Drive"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(Color.parseColor("#004F56"))
            background = pillDrawable("#B7EEF5", 999f)
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener { openInGoogleDriveDirectly() }
        }

        topBar.addView(backBtn)
        topBar.addView(titleText)
        topBar.addView(driveBtn)
        root.addView(
            topBar,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            setBackgroundColor(Color.parseColor("#E9EEF0"))
            overScrollMode = View.OVER_SCROLL_ALWAYS
            isVerticalScrollBarEnabled = false
            isLongClickable = true
            setOnLongClickListener { false }
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_NO_CACHE
        }

        webView.addJavascriptInterface(ReaderBridge(), "PdfReaderNative")

        val localFile = file
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/pdf/") { relPath ->
                if (relPath == "current.pdf" && localFile.exists()) {
                    try {
                        WebResourceResponse(
                            "application/pdf",
                            "UTF-8",
                            200,
                            "OK",
                            mapOf(
                                "Access-Control-Allow-Origin" to "*",
                                "Cache-Control" to "no-store"
                            ),
                            FileInputStream(localFile)
                        )
                    } catch (_: Exception) {
                        null
                    }
                } else {
                    null
                }
            }
            .build()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }
        }

        root.addView(webView)
        setContentView(root)

        webView.loadUrl("https://appassets.androidplatform.net/assets/pdfjs/reader.html")
    }

    private fun pillDrawable(hexColor: String, radiusDp: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp.toInt()).toFloat()
            setColor(Color.parseColor(hexColor))
        }

    private fun openInGoogleDriveDirectly() {
        val file = pdfFile ?: return
        try {
            val uri: Uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val driveIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                setPackage("com.google.android.apps.docs")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            try {
                startActivity(driveIntent)
            } catch (_: ActivityNotFoundException) {
                val fallback = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/pdf")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(fallback, "পিডিএফ ওপেন করুন"))
            }
        } catch (_: Exception) {
            Toast.makeText(this, "Google Drive ওপেন করা যায়নি।", Toast.LENGTH_SHORT).show()
        }
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
