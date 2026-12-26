package com.oddhay.hscpdf

import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.util.TypedValue
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.min

/**
 * 100% Native Android In-App PDF Reader powered by Android PdfRenderer.
 * Supports crisp high-DPI rendering, silky pinch-to-zoom (1x-4.5x), double-tap zoom,
 * smooth pan, horizontal swipe page navigation, and 1-tap "Google Drive" handoff.
 */
class PdfViewerActivity : ComponentActivity() {

    companion object {
        const val EXTRA_PDF_PATH = "extra_pdf_path"
        const val EXTRA_PDF_TITLE = "extra_pdf_title"
    }

    private var fileDescriptor: ParcelFileDescriptor? = null
    private var pdfRenderer: PdfRenderer? = null
    private var currentPageIndex = 0
    private var totalPages = 0
    private var currentBitmap: Bitmap? = null
    private var pdfFile: File? = null
    private var pdfTitle: String = "পিডিএফ রিডার"

    private lateinit var pageView: ZoomablePdfPageView
    private lateinit var pageCounterText: TextView
    private lateinit var prevBtn: TextView
    private lateinit var nextBtn: TextView
    private val renderExecutor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        WindowInsetsControllerCompat(window, window.decorView).isAppearanceLightStatusBars = true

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
            setBackgroundColor(Color.parseColor("#ECEFF1"))
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Top Bar (Back · Title · Open in Google Drive)
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#FFFFFF"))
            setPadding(dp(10), dp(10), dp(12), dp(10))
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
        root.addView(topBar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        // Main Zoomable Page Surface
        val pageContainer = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        pageView = ZoomablePdfPageView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            onSwipePage = { dir ->
                if (dir > 0 && currentPageIndex < totalPages - 1) {
                    renderPage(currentPageIndex + 1)
                } else if (dir < 0 && currentPageIndex > 0) {
                    renderPage(currentPageIndex - 1)
                }
            }
        }
        pageContainer.addView(pageView)
        root.addView(pageContainer)

        // Bottom Page Navigation Bar (Prev · Page X / Y · Next)
        val bottomBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#FFFFFF"))
            setPadding(dp(14), dp(10), dp(14), dp(10))
            elevation = dp(4).toFloat()
        }

        prevBtn = TextView(this).apply {
            text = "আগের পৃষ্ঠা"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(Color.parseColor("#004F56"))
            background = pillDrawable("#E2F4F7", 999f)
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener {
                if (currentPageIndex > 0) renderPage(currentPageIndex - 1)
            }
        }

        pageCounterText = TextView(this).apply {
            text = "লোড হচ্ছে..."
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(Color.parseColor("#132022"))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        nextBtn = TextView(this).apply {
            text = "পরের পৃষ্ঠা"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(Color.parseColor("#004F56"))
            background = pillDrawable("#E2F4F7", 999f)
            setPadding(dp(14), dp(8), dp(14), dp(8))
            setOnClickListener {
                if (currentPageIndex < totalPages - 1) renderPage(currentPageIndex + 1)
            }
        }

        bottomBar.addView(prevBtn)
        bottomBar.addView(pageCounterText)
        bottomBar.addView(nextBtn)
        root.addView(bottomBar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        setContentView(root)

        try {
            val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            val renderer = PdfRenderer(pfd)
            fileDescriptor = pfd
            pdfRenderer = renderer
            totalPages = renderer.pageCount
            if (totalPages > 0) {
                renderPage(0)
            } else {
                Toast.makeText(this, "পিডিএফ-এ কোনো পৃষ্ঠা পাওয়া যায়নি।", Toast.LENGTH_SHORT).show()
                finish()
            }
        } catch (_: Exception) {
            // Fallback directly to Google Drive if encrypted/special PDF
            openInGoogleDriveDirectly()
            finish()
        }
    }

    private fun pillDrawable(hexColor: String, radiusDp: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp.toInt()).toFloat()
            setColor(Color.parseColor(hexColor))
        }

    private fun renderPage(index: Int) {
        val renderer = pdfRenderer ?: return
        if (index < 0 || index >= renderer.pageCount) return
        currentPageIndex = index
        updateNavUi()

        try {
            renderExecutor.execute {
                try {
                    renderer.openPage(index).use { page ->
                        val targetWidth = max(1080, (resources.displayMetrics.widthPixels * 1.8f).toInt())
                        val scale = targetWidth.toFloat() / max(1, page.width)
                        val targetHeight = max(1, (page.height * scale).toInt())
                        val bmp = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888)
                        bmp.eraseColor(Color.WHITE)
                        page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)

                        runOnUiThread {
                            val old = currentBitmap
                            currentBitmap = bmp
                            pageView.setPageBitmap(bmp)
                            if (old != null && !old.isRecycled) old.recycle()
                        }
                    }
                } catch (_: Exception) {
                    // Ignore transient render failure
                }
            }
        } catch (_: Exception) {
            // Ignore rejected execution on teardown
        }
    }

    private fun updateNavUi() {
        pageCounterText.text = "${toBn(currentPageIndex + 1)} / ${toBn(totalPages)}"
        prevBtn.alpha = if (currentPageIndex > 0) 1f else 0.35f
        nextBtn.alpha = if (currentPageIndex < totalPages - 1) 1f else 0.35f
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

    private fun toBn(num: Int): String {
        val digits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')
        return num.toString().map { ch -> if (ch in '0'..'9') digits[ch - '0'] else ch }.joinToString("")
    }

    override fun onDestroy() {
        renderExecutor.shutdownNow()
        try {
            pdfRenderer?.close()
            fileDescriptor?.close()
        } catch (_: Exception) {
        }
        currentBitmap?.let { if (!it.isRecycled) it.recycle() }
        super.onDestroy()
    }
}

/**
 * Custom smooth Pinch-to-Zoom (1x–4.5x), Double-Tap Zoom, Pan & Horizontal Page Swipe View.
 */
private class ZoomablePdfPageView(context: android.content.Context) : ImageView(context) {

    var onSwipePage: ((Int) -> Unit)? = null

    private val matrixVals = FloatArray(9)
    private val imgMatrix = Matrix()
    private var minScale = 1f
    private var maxScale = 4.5f
    private var currentScale = 1f
    private var lastX = 0f
    private var lastY = 0f
    private var isDragging = false
    private var bmpWidth = 0
    private var bmpHeight = 0

    private val scaleDetector = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(detector: ScaleGestureDetector): Boolean {
                val factor = detector.scaleFactor
                val target = (currentScale * factor).coerceIn(minScale, maxScale)
                val applied = target / currentScale
                currentScale = target
                imgMatrix.postScale(applied, applied, detector.focusX, detector.focusY)
                fixBounds()
                imageMatrix = imgMatrix
                return true
            }
        }
    )

    private val gestureDetector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean {
                if (currentScale > minScale * 1.25f) {
                    fitToView()
                } else {
                    val target = minScale * 2.4f
                    val applied = target / currentScale
                    currentScale = target
                    imgMatrix.postScale(applied, applied, e.x, e.y)
                    fixBounds()
                    imageMatrix = imgMatrix
                }
                return true
            }

            override fun onFling(
                e1: MotionEvent?,
                e2: MotionEvent,
                velocityX: Float,
                velocityY: Float
            ): Boolean {
                if (currentScale <= minScale * 1.08f && kotlin.math.abs(velocityX) > 900f) {
                    if (velocityX < 0) onSwipePage?.invoke(1) else onSwipePage?.invoke(-1)
                    return true
                }
                return false
            }
        }
    )

    init {
        scaleType = ScaleType.MATRIX
        setBackgroundColor(Color.parseColor("#ECEFF1"))
    }

    fun setPageBitmap(bmp: Bitmap) {
        bmpWidth = bmp.width
        bmpHeight = bmp.height
        setImageBitmap(bmp)
        post { fitToView() }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (bmpWidth > 0 && bmpHeight > 0) fitToView()
    }

    private fun fitToView() {
        val vw = width.toFloat()
        val vh = height.toFloat()
        if (vw <= 0f || vh <= 0f || bmpWidth <= 0 || bmpHeight <= 0) return

        val scale = min(vw / bmpWidth, vh / bmpHeight)
        minScale = scale
        maxScale = scale * 4.5f
        currentScale = scale

        imgMatrix.reset()
        imgMatrix.postScale(scale, scale)
        val dx = (vw - bmpWidth * scale) / 2f
        val dy = (vh - bmpHeight * scale) / 2f
        imgMatrix.postTranslate(dx, dy)
        imageMatrix = imgMatrix
    }

    private fun fixBounds() {
        val vw = width.toFloat()
        val vh = height.toFloat()
        if (vw <= 0f || vh <= 0f) return

        imgMatrix.getValues(matrixVals)
        val tx = matrixVals[Matrix.MTRANS_X]
        val ty = matrixVals[Matrix.MTRANS_Y]
        val contentW = bmpWidth * currentScale
        val contentH = bmpHeight * currentScale

        var dx = 0f
        var dy = 0f

        if (contentW <= vw) {
            dx = (vw - contentW) / 2f - tx
        } else {
            if (tx > 0f) dx = -tx
            else if (tx + contentW < vw) dx = vw - (tx + contentW)
        }

        if (contentH <= vh) {
            dy = (vh - contentH) / 2f - ty
        } else {
            if (ty > 0f) dy = -ty
            else if (ty + contentH < vh) dy = vh - (ty + contentH)
        }

        imgMatrix.postTranslate(dx, dy)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(event)
        gestureDetector.onTouchEvent(event)

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                lastX = event.x
                lastY = event.y
                isDragging = true
            }
            MotionEvent.ACTION_MOVE -> {
                if (isDragging && !scaleDetector.isInProgress && currentScale > minScale * 1.02f) {
                    val dx = event.x - lastX
                    val dy = event.y - lastY
                    imgMatrix.postTranslate(dx, dy)
                    fixBounds()
                    imageMatrix = imgMatrix
                    lastX = event.x
                    lastY = event.y
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                isDragging = false
            }
        }
        return true
    }
}
