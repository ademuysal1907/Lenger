package com.lenger.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/** Arama sürerken uygulama arka plana alınsa da mikrofon/kamera çalışmaya devam etsin diye ön plan servisi. */
public class AramaServisi extends Service {

    static void baslat(Context c, boolean video) {
        try {
            ContextCompat.startForegroundService(c, new Intent(c, AramaServisi.class).putExtra("video", video));
        } catch (Exception ignored) { }
    }

    static void durdur(Context c) {
        c.stopService(new Intent(c, AramaServisi.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        boolean video = intent != null && intent.getBooleanExtra("video", false);
        BildirimServisi.kanallar(this);
        PendingIntent ac = PendingIntent.getActivity(this, 3,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, BildirimServisi.CH_ONGOING)
                .setSmallIcon(R.drawable.ic_stat_lenger)
                .setColor(0xFF2FB866)
                .setContentTitle("Lenger")
                .setContentText(video ? "Görüntülü arama sürüyor" : "Sesli arama sürüyor")
                .setOngoing(true)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setContentIntent(ac)
                .build();
        int tip = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            tip = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            if (video) tip |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
        }
        try {
            ServiceCompat.startForeground(this, 8, n, tip);
        } catch (Exception e) {
            // izin yoksa kamerasız / tipsiz dene
            try { ServiceCompat.startForeground(this, 8, n, Build.VERSION.SDK_INT >= 30 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0); }
            catch (Exception ignored) { stopSelf(); }
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
