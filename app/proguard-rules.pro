# Keep Android WebView @JavascriptInterface methods for Native PDF Bridge
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep public class com.oddhay.hscpdf.PdfNativeBridge {
    public *;
}
