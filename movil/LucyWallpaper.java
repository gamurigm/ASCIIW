package local.asciiw.lucy;

import android.content.res.AssetFileDescriptor;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.util.Log;
import android.view.SurfaceHolder;
import java.io.IOException;

public final class LucyWallpaper extends WallpaperService {
    @Override public Engine onCreateEngine() {
        return new VideoEngine();
    }

    private final class VideoEngine extends Engine {
        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Runnable open = this::open;
        private MediaPlayer player;
        private boolean ready;

        @Override public void onSurfaceCreated(SurfaceHolder holder) {
            super.onSurfaceCreated(holder);
            open();
        }

        private void open() {
            release();
            try (AssetFileDescriptor file = getResources().openRawResourceFd(R.raw.lucy)) {
                player = new MediaPlayer();
                player.setDataSource(file);
                player.setSurface(getSurfaceHolder().getSurface());
                player.setLooping(true);
                player.setVolume(0, 0);
                player.setOnPreparedListener(p -> {
                    if (p != player) return;
                    p.setVideoScalingMode(MediaPlayer.VIDEO_SCALING_MODE_SCALE_TO_FIT_WITH_CROPPING);
                    ready = true;
                    if (isVisible()) p.start();
                });
                player.setOnErrorListener((p, what, extra) -> {
                    Log.e("LucyWallpaper", "Error de video " + what + " / " + extra);
                    if (p == player) retry();
                    return true;
                });
                player.prepareAsync();
            } catch (IOException | RuntimeException e) {
                Log.e("LucyWallpaper", "No se pudo abrir el video", e);
                retry();
            }
        }

        // Android puede quitarle el chip de video para dárselo a otra app. Si no se ve, se abre al volver a verse.
        private void retry() {
            release();
            if (isVisible()) handler.postDelayed(open, 1000);
        }

        @Override public void onVisibilityChanged(boolean visible) {
            if (player == null) {
                if (visible) open();
                return;
            }
            if (!ready) return;
            try {
                if (visible) player.start();
                else player.pause();
            } catch (IllegalStateException e) { // Ya falló, pero el aviso aún no llega.
                retry();
            }
        }

        private void release() {
            handler.removeCallbacks(open);
            ready = false;
            if (player != null) player.release();
            player = null;
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder holder) {
            release();
            super.onSurfaceDestroyed(holder);
        }

        @Override public void onDestroy() {
            release();
            super.onDestroy();
        }
    }
}
