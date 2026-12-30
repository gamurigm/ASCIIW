package local.asciiw.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.IOException;
import java.io.OutputStream;

/** Guarda un archivo por partes en el álbum ASCIIW: abrir, escribir las veces que haga falta y cerrar. */
class Galeria {
    private final ContentResolver contenido;
    private Uri destino;
    private OutputStream salida;
    private String formato;

    Galeria(ContentResolver contenido) { this.contenido = contenido; }

    boolean abrir(String nombre, String tipo) {
        formato = tipo;
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre);
        v.put(MediaStore.MediaColumns.MIME_TYPE, tipo);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/ASCIIW");
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        try {
            destino = contenido.insert(tipo.startsWith("video/") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            salida = destino == null ? null : contenido.openOutputStream(destino);
            return salida != null;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    boolean escribir(String base64) {
        try {
            salida.write(Base64.decode(base64, Base64.DEFAULT));
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    /** Devuelve cómo ver el archivo, o null si no quedó guardado. Uno incompleto se borra: no debe aparecer. */
    Intent cerrar(boolean bien) {
        try {
            if (salida != null) salida.close();
        } catch (IOException | RuntimeException e) {
            bien = false;
        }
        Intent ver = null;
        try {
            if (destino != null && bien) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                if (contenido.update(destino, v, null, null) > 0)
                    ver = new Intent(Intent.ACTION_VIEW).setDataAndType(destino, formato)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        } catch (RuntimeException e) {
            ver = null;
        } finally {
            if (destino != null && ver == null) {
                try { contenido.delete(destino, null, null); } catch (RuntimeException ignored) {}
            }
            salida = null;
            destino = null;
        }
        return ver;
    }
}
