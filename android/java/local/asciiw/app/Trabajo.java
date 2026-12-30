package local.asciiw.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import android.os.PowerManager;

/** Mantiene viva la app mientras crea un archivo, aunque se salga de ella o se apague la pantalla. */
public class Trabajo extends Service {
    static final int LISTO = 2;
    private static final int EN_CURSO = 1;
    private PowerManager.WakeLock despierto;

    static Notification aviso(Context c, String titulo, int avance, Intent alTocar) {
        c.getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("trabajo", "Creación de archivos", NotificationManager.IMPORTANCE_LOW));
        Notification.Builder n = new Notification.Builder(c, "trabajo").setSmallIcon(R.drawable.letra)
                .setContentTitle(titulo).setOnlyAlertOnce(true).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, avance < 0 ? LISTO : EN_CURSO, alTocar,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        if (avance >= 0) n.setProgress(100, avance, avance == 0).setOngoing(true);
        return n.build();
    }

    @Override public void onCreate() {
        despierto = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "asciiw:trabajo");
        despierto.acquire(60 * 60 * 1000L);
    }

    // Android exige mostrar el aviso siempre, incluso cuando la orden es terminar.
    @Override public int onStartCommand(Intent orden, int marcas, int id) {
        int avance = orden.getIntExtra("avance", 0);
        try {
            startForeground(EN_CURSO, aviso(this, "Creando tu archivo", Math.max(0, avance), new Intent(this, App.class)));
        } catch (IllegalStateException e) {
            // Con el teléfono muy cargado la orden llega tarde y, si ya se salió de la app, Android la rechaza.
            stopSelf(); // El trabajo sigue sin el servicio mientras Android no cierre la app.
        }
        if (avance < 0) stopSelf();
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        if (despierto.isHeld()) despierto.release();
    }

    @Override public IBinder onBind(Intent orden) { return null; }
}
