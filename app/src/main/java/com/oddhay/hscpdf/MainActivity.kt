package com.oddhay.hscpdf

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : ComponentActivity() {

    companion object {
        private const val PREFS_THEME = "oddhay_theme_prefs"
        private const val KEY_IS_DARK = "is_dark"
        private const val KEY_SURFACE_HEX = "surface_hex"
        private const val APP_URL = "https://appassets.androidplatform.net/assets/www/index.html"
    }

    lateinit var rootContainer: FrameLayout
        private set
    private var webView: WebView? = null

    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val backCallback = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            val current = webView
            if (current != null) {
                current.evaluateJavascript(
                    "typeof window.__oddhayHandleBack === 'function' && window.__oddhayHandleBack()"
                ) { result ->
                    if (result != "true") {
                        if (current.canGoBack()) {
                            current.goBack()
                        } else {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                        }
                    }
                }
            } else {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
            }
        }
    }

    private val filePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val data = result.data
        val uris = mutableListOf<Uri>()

        val clipData = data?.clipData
        if (clipData != null && clipData.itemCount > 0) {
            for (i in 0 until clipData.itemCount) {
                clipData.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        } else {
            data?.data?.let { uris.add(it) }
        }

        callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
        }

        // Restore last saved theme immediately so cold start has zero light/dark flash.
        val prefs = getSharedPreferences(PREFS_THEME, Context.MODE_PRIVATE)
        val savedDark = prefs.getBoolean(KEY_IS_DARK, false)
        val savedSurfaceHex = prefs.getString(KEY_SURFACE_HEX, null)
        val initialSurface = parseSurfaceColor(savedDark, savedSurfaceHex)

        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = !savedDark
        insetsController.isAppearanceLightNavigationBars = !savedDark
        window.decorView.setBackgroundColor(initialSurface)

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(initialSurface)
        }

        setContentView(rootContainer)

        // Apply system bar + IME (keyboard) padding ONLY here; web app disables duplicate safe-area-inset inside APK.
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        val wv = createConfiguredWebView(initialSurface)
        webView = wv
        rootContainer.addView(wv)

        onBackPressedDispatcher.addCallback(this, backCallback)

        wv.loadUrl(APP_URL)
    }

    fun setBackInterceptEnabled(enabled: Boolean) {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            backCallback.isEnabled = enabled
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createConfiguredWebView(initialSurface: Int): WebView {
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        return WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(initialSurface)
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
            }

            addJavascriptInterface(PdfNativeBridge(this@MainActivity), "AndroidPdfBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val url = request.url.toString()
                    if (url.startsWith("https://appassets.androidplatform.net/")) {
                        return false
                    }
                    val scheme = request.url.scheme?.lowercase()
                    if (scheme != "http" && scheme != "https" && scheme != "mailto") {
                        return true
                    }
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, request.url))
                        true
                    } catch (_: Exception) {
                        true
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView,
                    detail: RenderProcessGoneDetail
                ): Boolean {
                    if (isFinishing || isDestroyed) return true
                    val current = webView
                    if (current === view) {
                        filePathCallback?.onReceiveValue(null)
                        filePathCallback = null
                        detachAndDestroyWebView(current)
                        webView = null
                        val prefs = getSharedPreferences(PREFS_THEME, Context.MODE_PRIVATE)
                        val surface = parseSurfaceColor(
                            prefs.getBoolean(KEY_IS_DARK, false),
                            prefs.getString(KEY_SURFACE_HEX, null)
                        )
                        val replacement = createConfiguredWebView(surface)
                        webView = replacement
                        rootContainer.addView(replacement)
                        replacement.loadUrl(APP_URL)
                    }
                    return true
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback

                    val acceptList = fileChooserParams.acceptTypes
                        ?.map { it.lowercase() }
                        .orEmpty()
                    val wantsJson = acceptList.any { it.contains("json") }

                    val intent = if (wantsJson) {
                        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                            putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                arrayOf("application/json", "text/plain", "application/octet-stream")
                            )
                        }
                    } else {
                        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "application/pdf"
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                    }

                    return try {
                        filePickerLauncher.launch(intent)
                        true
                    } catch (_: Exception) {
                        filePathCallback = null
                        false
                    }
                }
            }
        }
    }

    private fun parseSurfaceColor(isDark: Boolean, surfaceHex: String?): Int {
        val fallback = if (isDark) "#0D1415" else "#F1FAFB"
        return try {
            val raw = surfaceHex?.trim().orEmpty()
            if (raw.startsWith("#") && (raw.length == 7 || raw.length == 4)) {
                Color.parseColor(raw)
            } else {
                Color.parseColor(fallback)
            }
        } catch (_: Exception) {
            Color.parseColor(fallback)
        }
    }

    fun applyThemeSurface(isDark: Boolean, surfaceHex: String?) {
        // Persist theme choice asynchronously for instant cold-start matching
        getSharedPreferences(PREFS_THEME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_IS_DARK, isDark)
            .putString(KEY_SURFACE_HEX, surfaceHex?.trim())
            .apply()

        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            val controller = WindowInsetsControllerCompat(window, window.decorView)
            controller.isAppearanceLightStatusBars = !isDark
            controller.isAppearanceLightNavigationBars = !isDark

            val parsedColor = parseSurfaceColor(isDark, surfaceHex)
            rootContainer.setBackgroundColor(parsedColor)
            webView?.setBackgroundColor(parsedColor)
            window.decorView.setBackgroundColor(parsedColor)
        }
    }

    private fun detachAndDestroyWebView(wv: WebView) {
        try {
            wv.removeJavascriptInterface("AndroidPdfBridge")
            wv.stopLoading()
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        } catch (_: Exception) {
        }
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        webView?.evaluateJavascript(
            "typeof window.__oddhayOnNativeResume === 'function' && window.__oddhayOnNativeResume()",
            null
        )
    }

    override fun onPause() {
        webView?.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView?.let { detachAndDestroyWebView(it) }
        webView = null
        super.onDestroy()
    }
}
