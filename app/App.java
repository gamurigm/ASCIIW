package local.asciiw.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.OutputStream;

public class App extends Activity {
    // WebCodecs exige HTTPS. Esta dirección no existe: los archivos salen del propio APK.
    private static final String SITIO = "https://asciiw.invalid/";
    private WebView web;
    private ValueCallback<Uri[]> eleccion;
    private volatile boolean trabajando, visible;

    @Override protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this) {
            // Si la página nota que no se ve, Android pausa el video de origen y el trabajo se queda a medias.
            @Override protected void onWindowVisibilityChanged(int estado) {
                super.onWindowVisibilityChanged(trabajando ? VISIBLE : estado);
            }
        };
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Puente(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (!url.startsWith(SITIO)) return null;
                String ruta = r.getUrl().getPath().substring(1);
                String tipo = ruta.endsWith(".html") ? "text/html" : ruta.endsWith(".css") ? "text/css" : ruta.endsWith(".js") ? "text/javascript" : "font/woff2";
                try {
                    return new WebResourceResponse(tipo, ruta.endsWith(".woff2") ? null : "utf-8", getAssets().open(ruta));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", null, null);
                }
            }
            // Con poca memoria Android puede cerrar solo la página. Se vuelve a abrir con el último archivo.
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !r.getUrl().toString().startsWith(SITIO);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> respuesta, FileChooserParams p) {
                if (eleccion != null) eleccion.onReceiveValue(null);
                eleccion = respuesta;
                Intent abrir = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                        .putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"image/*", "video/*"});
                startActivityForResult(abrir, 1);
                return true;
            }
        });
        web.loadUrl(SITIO + "index.html");
    }

    @Override protected void onActivityResult(int pedido, int resultado, Intent datos) {
        if (eleccion == null) return;
        eleccion.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultado, datos));
        eleccion = null;
    }

    // Atrás oculta la app en lugar de cerrarla: así no se pierde el trabajo en curso.
    @Override public void onBackPressed() { moveTaskToBack(true); }
    @Override protected void onStart() {
        super.onStart();
        visible = true;
        getSystemService(NotificationManager.class).cancel(Trabajo.LISTO);
    }
    @Override protected void onStop() { super.onStop(); visible = false; }
    @Override protected void onPause() { super.onPause(); if (!trabajando) web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() {
        stopService(new Intent(this, Trabajo.class));
        web.destroy();
        super.onDestroy();
    }

    private class Puente {
        private Uri destino;
        private OutputStream salida;
        private String formato;

        @JavascriptInterface public boolean abrir(String nombre, String tipo) {
            formato = tipo;
            boolean video = tipo.startsWith("video/");
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre);
            v.put(MediaStore.MediaColumns.MIME_TYPE, tipo);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/ASCIIW");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            try {
                destino = getContentResolver().insert(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                salida = destino == null ? null : getContentResolver().openOutputStream(destino);
                return salida != null;
            } catch (IOException | RuntimeException e) {
                return false;
            }
        }

        @JavascriptInterface public boolean escribir(String base64) {
            try {
                salida.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException | RuntimeException e) {
                return false;
            }
        }

        // Un archivo incompleto se borra: no debe aparecer en la Galería.
        @JavascriptInterface public boolean cerrar(boolean bien) {
            try {
                if (salida != null) salida.close();
            } catch (IOException e) {
                bien = false;
            }
            if (destino != null) {
                if (bien) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(destino, v, null, null);
                    if (!visible) {
                        Intent ver = new Intent(Intent.ACTION_VIEW).setDataAndType(destino, formato)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        getSystemService(NotificationManager.class).notify(Trabajo.LISTO,
                                Trabajo.aviso(App.this, "Listo: guardado en la Galería", -1, ver));
                    }
                } else {
                    getContentResolver().delete(destino, null, null);
                }
            }
            salida = null;
            destino = null;
            return bien;
        }

        @JavascriptInterface public void copiar(String texto) {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("ASCIIW", texto));
        }

        @JavascriptInterface public void avisos() {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 2));
        }

        // 0 empieza, hasta 100 avanza y -1 termina.
        @JavascriptInterface public void trabajo(int avance) {
            runOnUiThread(() -> {
                boolean empieza = avance >= 0 && !trabajando, termina = avance < 0 && trabajando;
                trabajando = avance >= 0;
                if (!trabajando && !termina) return;
                Intent orden = new Intent(App.this, Trabajo.class).putExtra("avance", avance);
                try {
                    if (empieza) startForegroundService(orden);
                    else startService(orden);
                } catch (RuntimeException e) {
                    // Sin el servicio, el trabajo sigue igual mientras la app esté abierta.
                }
                if (termina && !visible) {
                    web.dispatchWindowVisibilityChanged(View.GONE);
                    web.onPause();
                }
            });
        }
    }
}
