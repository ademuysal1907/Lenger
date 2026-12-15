package com.lenger.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Iterator;

/**
 * Uygulama kapalıyken yeni mesajları bildirir. Ön plan servisi olarak çalışır ve Firestore'u REST ile
 * ~30 saniyede bir yoklar (FCM için Blaze planı gerektiğinden ücretsiz yol). Oturum bilgisi (refresh token)
 * uygulama içinden Arkaplan.baslat ile verilir.
 */
public class BildirimServisi extends Service {

    static final String PREF = "lenger_arkaplan";
    static final String CH_BG = "arka_plan";
    static final String CH_MSG = "mesajlar";
    static final String CH_CALL = "aramalar";
    static final String CH_ONGOING = "arama_suruyor";
    static final String ACT_POLL = "com.lenger.app.YOKLA";
    static volatile boolean onTop = false;
    private static final long ARALIK = 30_000L;

    private HandlerThread thread;
    private Handler handler;
    private String idToken;
    private long idTokenBitis;
    private final Runnable dongu = new Runnable() {
        @Override public void run() {
            yoklaGuvenli();
            if (handler != null) handler.postDelayed(this, ARALIK);
        }
    };

    static void baslat(Context c) {
        try { ContextCompat.startForegroundService(c, new Intent(c, BildirimServisi.class)); } catch (Exception ignored) { }
    }

    static void durdur(Context c) {
        c.stopService(new Intent(c, BildirimServisi.class));
    }

    static boolean oturumVar(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREF, MODE_PRIVATE);
        return p.getString("uid", null) != null && p.getString("refresh", null) != null && p.getBoolean("acik", true);
    }

    static void kanallar(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH_BG) == null) {
            NotificationChannel bg = new NotificationChannel(CH_BG, "Arka plan bağlantısı", NotificationManager.IMPORTANCE_MIN);
            bg.setDescription("Uygulama kapalıyken mesajları dinler");
            bg.setShowBadge(false);
            nm.createNotificationChannel(bg);
        }
        if (nm.getNotificationChannel(CH_MSG) == null) {
            NotificationChannel m = new NotificationChannel(CH_MSG, "Mesajlar", NotificationManager.IMPORTANCE_HIGH);
            m.setDescription("Yeni mesajlar");
            m.enableVibration(true);
            nm.createNotificationChannel(m);
        }
        if (nm.getNotificationChannel(CH_CALL) == null) {
            NotificationChannel a = new NotificationChannel(CH_CALL, "Gelen aramalar", NotificationManager.IMPORTANCE_HIGH);
            a.setDescription("Sesli ve görüntülü aramalar");
            a.enableVibration(true);
            a.setVibrationPattern(new long[]{0, 700, 500, 700, 1200});
            a.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE),
                    new android.media.AudioAttributes.Builder()
                            .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(a);
        }
        if (nm.getNotificationChannel(CH_ONGOING) == null) {
            NotificationChannel o = new NotificationChannel(CH_ONGOING, "Süren arama", NotificationManager.IMPORTANCE_LOW);
            o.setDescription("Arama sürerken gösterilir");
            o.setShowBadge(false);
            nm.createNotificationChannel(o);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        kanallar(this);
        PendingIntent ac = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, CH_BG)
                .setSmallIcon(R.drawable.ic_stat_lenger)
                .setColor(0xFF2FB866)
                .setContentTitle("Lenger")
                .setContentText("Yeni mesajlar için bağlı")
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .setContentIntent(ac)
                .build();
        int tip = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING : 0;
        ServiceCompat.startForeground(this, 7, n, tip);
        thread = new HandlerThread("lenger-yoklama");
        thread.start();
        handler = new Handler(thread.getLooper());
        handler.post(dongu);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!oturumVar(this)) { stopSelf(); return START_NOT_STICKY; }
        if (intent != null && ACT_POLL.equals(intent.getAction()) && handler != null) handler.post(this::yoklaGuvenli);
        alarmKur();
        return START_STICKY;
    }

    /** Telefon uzun süre kilitliyken (Doze) döngü durabilir; alarm servisi ara sıra uyandırır. */
    private void alarmKur() {
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        Intent i = new Intent(this, BildirimServisi.class).setAction(ACT_POLL);
        PendingIntent pi = PendingIntent.getService(this, 2, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (am != null) am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 60_000L, pi);
    }

    @Override
    public void onDestroy() {
        if (handler != null) handler.removeCallbacksAndMessages(null);
        if (thread != null) thread.quitSafely();
        handler = null;
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        Intent i = new Intent(this, BildirimServisi.class).setAction(ACT_POLL);
        PendingIntent pi = PendingIntent.getService(this, 2, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
        if (am != null && pi != null) am.cancel(pi);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    // ------------------------------------------------------------------ yoklama

    private synchronized void yoklaGuvenli() {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = pm != null ? pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lenger:yoklama") : null;
        try {
            if (wl != null) wl.acquire(25_000L);
            yokla();
        } catch (OturumBitti e) {
            getSharedPreferences(PREF, MODE_PRIVATE).edit().remove("refresh").apply();
            stopSelf();
        } catch (Exception ignored) {
            // ağ yok vb. — bir sonraki turda tekrar denenir
        } finally {
            if (wl != null && wl.isHeld()) wl.release();
        }
    }

    static class OturumBitti extends Exception { }

    private String token(SharedPreferences p) throws Exception {
        if (idToken != null && System.currentTimeMillis() < idTokenBitis) return idToken;
        String key = p.getString("apiKey", "");
        String body = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(p.getString("refresh", ""), "UTF-8");
        HttpURLConnection con = (HttpURLConnection) new URL("https://securetoken.googleapis.com/v1/token?key=" + key).openConnection();
        con.setRequestMethod("POST");
        con.setDoOutput(true);
        con.setConnectTimeout(15000);
        con.setReadTimeout(20000);
        con.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
        try (OutputStream o = con.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
        int code = con.getResponseCode();
        if (code == 400 || code == 401 || code == 403) throw new OturumBitti();
        if (code != 200) throw new Exception("token HTTP " + code);
        JSONObject j = new JSONObject(oku(con.getInputStream()));
        idToken = j.getString("id_token");
        idTokenBitis = System.currentTimeMillis() + (Long.parseLong(j.optString("expires_in", "3600")) - 120) * 1000L;
        String yeni = j.optString("refresh_token", null);
        if (yeni != null && !yeni.isEmpty()) p.edit().putString("refresh", yeni).apply();
        return idToken;
    }

    private void yokla() throws Exception {
        SharedPreferences p = getSharedPreferences(PREF, MODE_PRIVATE);
        String uid = p.getString("uid", null), proje = p.getString("projectId", null);
        if (uid == null || proje == null || p.getString("refresh", null) == null) throw new OturumBitti();
        String tok = token(p);

        JSONObject sorgu = new JSONObject().put("structuredQuery", new JSONObject()
                .put("from", new JSONArray().put(new JSONObject().put("collectionId", "chats")))
                .put("where", new JSONObject().put("fieldFilter", new JSONObject()
                        .put("field", new JSONObject().put("fieldPath", "members"))
                        .put("op", "ARRAY_CONTAINS")
                        .put("value", new JSONObject().put("stringValue", uid)))));
        String kok = "https://firestore.googleapis.com/v1/projects/" + proje + "/databases/(default)/documents";
        JSONArray sonuc = istek(kok + ":runQuery", tok, sorgu);
        if (sonuc == null) return;

        long basla = p.getLong("baslangic", System.currentTimeMillis());
        SharedPreferences.Editor ed = p.edit();
        NotificationManagerCompat nm = NotificationManagerCompat.from(this);
        JSONArray teslim = new JSONArray();
        for (int i = 0; i < sonuc.length(); i++) {
            JSONObject d = sonuc.getJSONObject(i).optJSONObject("document");
            if (d == null) continue;
            String ad = d.getString("name");
            String chatId = ad.substring(ad.lastIndexOf('/') + 1);
            JSONObject f = d.optJSONObject("fields");
            if (f == null) continue;
            long guncel = zaman(f.optJSONObject("updatedAt"));
            long okundu = zaman(alan(f, "reads", uid));
            JSONObject lm = harita(f, "lastMessage");
            String gonderen = lm != null ? str(lm, "senderId") : null;
            int nid = chatId.hashCode();
            if (okundu >= guncel) { nm.cancel(nid); continue; }
            // "iletildi" bilgisi: mesaj bu telefona ulaştı
            if (lm != null && gonderen != null && !uid.equals(gonderen) && zaman(alan(f, "delivered", uid)) < guncel) {
                teslim.put(new JSONObject()
                        .put("update", new JSONObject().put("name", ad).put("fields", new JSONObject()))
                        .put("updateMask", new JSONObject().put("fieldPaths", new JSONArray()))
                        .put("updateTransforms", new JSONArray().put(new JSONObject()
                                .put("fieldPath", "delivered.`" + uid + "`").put("setToServerValue", "REQUEST_TIME")))
                        .put("currentDocument", new JSONObject().put("exists", true)));
            }
            if (lm == null || uid.equals(gonderen) || guncel <= basla || guncel <= p.getLong("n_" + chatId, 0)) continue;
            if (onTop) continue;   // uygulama açıkken bildirimi uygulamanın kendisi gösterir
            ed.putLong("n_" + chatId, guncel);
            if (!sessiz(p, chatId)) bildir(nm, nid, chatId, f, lm);
        }
        ed.apply();
        if (teslim.length() > 0) {
            try { istek(kok + ":commit", tok, new JSONObject().put("writes", teslim)); } catch (Exception ignored) { }
        }
        aramalar(kok, tok, uid);
    }

    private static boolean sessiz(SharedPreferences p, String chatId) {
        try {
            long bitis = new JSONObject(p.getString("sessiz", "{}")).optLong(chatId, 0);
            return bitis == -1 || bitis > System.currentTimeMillis();
        } catch (Exception e) { return false; }
    }

    /** Çalmakta olan gelen aramaları denetler; uygulama kapalıysa zil çalan bildirim gösterir. */
    private void aramalar(String kok, String tok, String uid) throws Exception {
        JSONArray filtre = new JSONArray()
                .put(new JSONObject().put("fieldFilter", new JSONObject()
                        .put("field", new JSONObject().put("fieldPath", "callee")).put("op", "EQUAL")
                        .put("value", new JSONObject().put("stringValue", uid))))
                .put(new JSONObject().put("fieldFilter", new JSONObject()
                        .put("field", new JSONObject().put("fieldPath", "status")).put("op", "EQUAL")
                        .put("value", new JSONObject().put("stringValue", "ringing"))));
        JSONObject sorgu = new JSONObject().put("structuredQuery", new JSONObject()
                .put("from", new JSONArray().put(new JSONObject().put("collectionId", "calls")))
                .put("where", new JSONObject().put("compositeFilter", new JSONObject().put("op", "AND").put("filters", filtre))));
        JSONArray sonuc;
        try { sonuc = istek(kok + ":runQuery", tok, sorgu); } catch (Exception e) { return; }   // kurallar henüz yayınlanmamış olabilir
        if (sonuc == null) return;
        for (int i = 0; i < sonuc.length(); i++) {
            JSONObject d = sonuc.getJSONObject(i).optJSONObject("document");
            if (d == null) continue;
            JSONObject f = d.optJSONObject("fields");
            if (f == null) continue;
            String ad = d.getString("name");
            String callId = ad.substring(ad.lastIndexOf('/') + 1);
            long t = zaman(f.optJSONObject("createdAt"));
            if (System.currentTimeMillis() - t > 50_000L || onTop) continue;
            // Aynı arama için yalnızca bir kez çal (uygulama da bildirmiş olabilir)
            SharedPreferences p = getSharedPreferences(PREF, MODE_PRIVATE);
            if (p.getBoolean("c_" + callId, false)) continue;
            p.edit().putBoolean("c_" + callId, true).apply();
            JSONObject v = f.optJSONObject("video");
            boolean video = v != null && v.optBoolean("booleanValue", false);
            String kim = str(f, "callerName");
            Arama.gelenBildir(this, callId, kim != null && !kim.isEmpty() ? kim : "Lenger", video);
        }
    }

    /** Firestore REST isteği; 401'de token yenilenir ve null döner. */
    private JSONArray istek(String url, String tok, JSONObject govde) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setRequestMethod("POST");
        con.setDoOutput(true);
        con.setConnectTimeout(15000);
        con.setReadTimeout(25000);
        con.setRequestProperty("Content-Type", "application/json");
        con.setRequestProperty("Authorization", "Bearer " + tok);
        try (OutputStream o = con.getOutputStream()) { o.write(govde.toString().getBytes(StandardCharsets.UTF_8)); }
        int code = con.getResponseCode();
        if (code == 401) { idToken = null; return null; }
        if (code != 200) throw new Exception("HTTP " + code);
        String s = oku(con.getInputStream()).trim();
        return s.startsWith("[") ? new JSONArray(s) : new JSONArray().put(new JSONObject(s));
    }

    private void bildir(NotificationManagerCompat nm, int nid, String chatId, JSONObject f, JSONObject lm) {
        boolean grup = "group".equals(str(f, "type"));
        boolean sistem = lm.has("system") && lm.optJSONObject("system") != null && lm.optJSONObject("system").optBoolean("booleanValue");
        String kim = str(lm, "senderName");
        String tur = str(lm, "type");
        String metin = "image".equals(tur) ? "📷 Fotoğraf" : "video".equals(tur) ? "🎬 Video" : "audio".equals(tur) ? "🎤 Sesli mesaj" : str(lm, "text");
        if (metin == null) metin = "";
        String baslik = grup ? (str(f, "name") != null ? str(f, "name") : "Grup") : (kim != null && !kim.isEmpty() ? kim : "Lenger");
        String govde = (grup && !sistem && kim != null ? kim + ": " : "") + metin;
        if (getSharedPreferences(PREF, MODE_PRIVATE).getBoolean("gizli", false)) govde = "Yeni mesaj";
        Intent ac = new Intent(this, MainActivity.class).putExtra("chatId", chatId)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, nid, ac, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, CH_MSG)
                .setSmallIcon(R.drawable.ic_stat_lenger)
                .setColor(0xFF2FB866)
                .setContentTitle(baslik)
                .setContentText(govde)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(govde))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setContentIntent(pi)
                .build();
        try { nm.notify(nid, n); } catch (SecurityException ignored) { /* bildirim izni yok */ }
    }

    // ------------------------------------------------------------------ Firestore REST yardımcıları

    private static JSONObject harita(JSONObject fields, String ad) {
        JSONObject v = fields.optJSONObject(ad);
        if (v == null) return null;
        JSONObject m = v.optJSONObject("mapValue");
        return m != null ? m.optJSONObject("fields") : null;
    }

    private static JSONObject alan(JSONObject fields, String map, String key) {
        JSONObject m = harita(fields, map);
        return m != null ? m.optJSONObject(key) : null;
    }

    private static String str(JSONObject fields, String ad) {
        JSONObject v = fields.optJSONObject(ad);
        return v != null && v.has("stringValue") ? v.optString("stringValue") : null;
    }

    private static long zaman(JSONObject v) {
        if (v == null || !v.has("timestampValue")) return 0;
        try { return Instant.parse(v.optString("timestampValue")).toEpochMilli(); } catch (Exception e) { return 0; }
    }

    private static String oku(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        try (InputStream s = in) { while ((n = s.read(b)) > 0) bo.write(b, 0, n); }
        return new String(bo.toByteArray(), StandardCharsets.UTF_8);
    }

    @SuppressWarnings("unused")
    private static Iterator<String> anahtarlar(JSONObject o) { return o.keys(); }
}
