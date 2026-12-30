package local.asciiw.app;

import android.content.res.AssetManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** Sirve la página desde el propio APK y no deja salir de ella. */
class Sitio extends WebViewClient {
    // WebCodecs exige HTTPS. Esta dirección no existe.
    private static final String RAIZ = "https://asciiw.invalid/";
    static final String INICIO = RAIZ + "index.html";
    private final AssetManager archivos;

    Sitio(AssetManager archivos) { this.archivos = archivos; }

    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!r.getUrl().toString().startsWith(RAIZ)) return null;
        String ruta = r.getUrl().getPath().substring(1);
        try {
            boolean binario = ruta.endsWith(".woff2") || ruta.endsWith(".png");
            return new WebResourceResponse(tipo(ruta), binario ? null : "utf-8", archivos.open(ruta));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", null, null);
        }
    }

    private static String tipo(String ruta) {
        return ruta.endsWith(".html") ? "text/html" : ruta.endsWith(".css") ? "text/css"
                : ruta.endsWith(".js") ? "text/javascript" : ruta.endsWith(".png") ? "image/png" : "font/woff2";
    }

    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !r.getUrl().toString().startsWith(RAIZ);
    }
}
