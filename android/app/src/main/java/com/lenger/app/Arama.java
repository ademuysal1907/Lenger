package com.lenger.app;

import android.app.Activity;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Sesli/görüntülü arama için yerel işler: ses yönlendirme, zil, gelen arama bildirimi, arka plan servisi. */
@CapacitorPlugin(name = "Arama")
public class Arama extends Plugin {

    private static Ringtone zil;

    static int nid(String callId) { return ("call:" + callId).hashCode(); }

    /** Gelen arama bildirimi (zil sesi susturulana / arama bitene kadar çalar). Aynı arama için bir kez gösterilir. */
    static void gelenBildir(Context c, String callId, String ad, boolean video) {
        BildirimServisi.kanallar(c);
        int id = nid(callId);
        Intent ac = new Intent(c, MainActivity.class).putExtra("callId", callId)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, ac, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Intent cev = new Intent(c, MainActivity.class).putExtra("callId", callId).putExtra("cevapla", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pc = PendingIntent.getActivity(c, id + 1, cev, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(c, BildirimServisi.CH_CALL)
                .setSmallIcon(R.drawable.ic_stat_lenger)
                .setColor(0xFF2FB866)
                .setContentTitle(ad)
                .setContentText(video ? "Gelen görüntülü arama" : "Gelen sesli arama")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setOngoing(true)
                .setAutoCancel(true)
                .setTimeoutAfter(60_000L)
                .setFullScreenIntent(pi, true)
                .setContentIntent(pi)
                .addAction(0, "Cevapla", pc)
                .build();
        n.flags |= Notification.FLAG_INSISTENT;
        try { NotificationManagerCompat.from(c).notify(id, n); } catch (SecurityException ignored) { }
    }

    static void gelenIptal(Context c, String callId) {
        NotificationManagerCompat.from(c).cancel(nid(callId));
    }

    @PluginMethod
    public void gelenBildir(PluginCall call) {
        getContext().getSharedPreferences(BildirimServisi.PREF, Context.MODE_PRIVATE).edit()
                .putBoolean("c_" + call.getString("callId", ""), true).apply();   // servis tekrar çalmasın
        gelenBildir(getContext(), call.getString("callId", ""), call.getString("ad", "Lenger"), call.getBoolean("video", false));
        call.resolve();
    }

    @PluginMethod
    public void gelenIptal(PluginCall call) {
        gelenIptal(getContext(), call.getString("callId", ""));
        call.resolve();
    }

    /** Uygulama açıkken gelen aramada telefonun zil sesini çalar. */
    @PluginMethod
    public void zil(PluginCall call) {
        boolean acik = call.getBoolean("acik", false);
        Context c = getContext();
        Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (zil != null) { try { zil.stop(); } catch (Exception ignored) { } zil = null; }
        if (v != null) v.cancel();
        if (acik) {
            try {
                zil = RingtoneManager.getRingtone(c, RingtoneManager.getActualDefaultRingtoneUri(c, RingtoneManager.TYPE_RINGTONE));
                if (zil != null) {
                    if (Build.VERSION.SDK_INT >= 28) zil.setLooping(true);
                    zil.play();
                }
            } catch (Exception ignored) { }
            if (v != null) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 700, 500, 700, 1200}, 0));
        }
        call.resolve();
    }

    /** Arama başladı: ses iletişim moduna geçer, arka planda da sürmesi için ön plan servisini açar. */
    @PluginMethod
    public void basla(PluginCall call) {
        boolean video = call.getBoolean("video", false);
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am != null) {
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            hoparlorAyarla(am, video);
        }
        AramaServisi.baslat(getContext(), video);
        call.resolve();
    }

    @PluginMethod
    public void hoparlor(PluginCall call) {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am != null) hoparlorAyarla(am, call.getBoolean("acik", false));
        call.resolve();
    }

    private static void hoparlorAyarla(AudioManager am, boolean acik) {
        if (Build.VERSION.SDK_INT >= 31) {
            if (acik) {
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { am.setCommunicationDevice(d); return; }
                }
            } else {
                am.clearCommunicationDevice();
            }
        } else {
            am.setSpeakerphoneOn(acik);
        }
    }

    @PluginMethod
    public void bitir(PluginCall call) {
        Context c = getContext();
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am != null) {
            if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice(); else am.setSpeakerphoneOn(false);
            am.setMode(AudioManager.MODE_NORMAL);
        }
        if (zil != null) { try { zil.stop(); } catch (Exception ignored) { } zil = null; }
        Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null) v.cancel();
        AramaServisi.durdur(c);
        Activity a = getActivity();
        if (a != null) a.runOnUiThread(() -> { a.setShowWhenLocked(false); a.setTurnScreenOn(false); });
        call.resolve();
    }
}
