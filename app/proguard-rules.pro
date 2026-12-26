# Keep Android WebView @JavascriptInterface classes and methods
-keepattributes *Annotation*,JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep public class com.oddhay.hscpdf.PdfNativeBridge {
    public *;
}
-keep class com.oddhay.hscpdf.PdfViewerActivity$ReaderBridge {
    *;
}
