package local.asciiw.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/** Pantalla única: muestra el editor web y lo conecta con el teléfono. */
public class App extends Activity {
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
        web.setBackgroundColor(getColor(R.color.tinta)); // Sin esto se ve un destello blanco mientras carga la página.
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Puente(), "Android");
        web.setWebViewClient(new Sitio(getAssets()) {
            // Con poca memoria Android puede cerrar solo la página. Se vuelve a abrir con el último archivo.
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();
                return true;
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
        web.loadUrl(Sitio.INICIO);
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

    // Lo que la página puede pedir. src/plataforma/android.ts es la otra mitad.
    private class Puente {
        private final Galeria galeria = new Galeria(getContentResolver());

        @JavascriptInterface public boolean abrir(String nombre, String tipo) { return galeria.abrir(nombre, tipo); }
        @JavascriptInterface public boolean escribir(String base64) { return galeria.escribir(base64); }
        @JavascriptInterface public boolean cerrar(boolean bien) {
            Intent ver = galeria.cerrar(bien);
            if (ver != null && !visible)
                getSystemService(NotificationManager.class).notify(Trabajo.LISTO,
                        Trabajo.aviso(App.this, "Listo: guardado en la Galería", -1, ver));
            return ver != null;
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
