package com.lenger.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Uygulama içi güncelleme: sürüm bilgisini okur, APK parçalarını Drive'dan indirir, sha256 ile doğrular, kurulumu açar. */
@CapacitorPlugin(name = "Guncelleme")
public class Guncelleme extends Plugin {

    private static final String DRIVE_DL = "https://drive.usercontent.google.com/download?export=download&confirm=t&id=";
    private volatile boolean busy = false;

    @PluginMethod
    public void surum(PluginCall call) {
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("versionCode", Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode);
            r.put("version", pi.versionName);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Sürüm belgesini metin olarak getirir (WebView'deki CORS kısıtına takılmamak için yerel istek). */
    @PluginMethod
    public void oku(PluginCall call) {
        String url = call.getString("url");
        if (url == null) { call.reject("url yok"); return; }
        new Thread(() -> {
            try {
                HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
                con.setConnectTimeout(15000);
                con.setReadTimeout(20000);
                con.setInstanceFollowRedirects(true);
                int code = con.getResponseCode();
                if (code != 200) throw new Exception("HTTP " + code);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                try (InputStream in = con.getInputStream()) {
                    byte[] b = new byte[16384];
                    int n;
                    while ((n = in.read(b)) > 0) bo.write(b, 0, n);
                } finally {
                    con.disconnect();
                }
                JSObject r = new JSObject();
                r.put("text", new String(bo.toByteArray(), StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : e.toString());
            }
        }).start();
    }

    private boolean izinVar() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void kurulumIzni(PluginCall call) {
        JSObject r = new JSObject();
        r.put("izin", izinVar());
        call.resolve(r);
    }

    @PluginMethod
    public void izinAyari(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    private File apkFile() {
        File dir = new File(getContext().getCacheDir(), "guncelleme");
        dir.mkdirs();
        return new File(dir, "Lenger.apk");
    }

    /** { parts: [driveId...], size, sha256 } → indirir, doğrular, kurulumu başlatır. "ilerleme" olayı: { pct } */
    @PluginMethod
    public void indirKur(PluginCall call) {
        if (busy) { call.reject("Güncelleme zaten indiriliyor"); return; }
        JSArray parts = call.getArray("parts");
        long total = call.getLong("size", 0L);
        String want = call.getString("sha256", "");
        if (parts == null || parts.length() == 0) { call.reject("Güncelleme dosyası yok"); return; }
        busy = true;
        new Thread(() -> {
            File out = apkFile();
            try {
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                long got = 0, last = 0;
                byte[] buf = new byte[256 * 1024];
                try (FileOutputStream f = new FileOutputStream(out)) {
                    for (int p = 0; p < parts.length(); p++) {
                        HttpURLConnection con = (HttpURLConnection) new URL(DRIVE_DL + parts.getString(p)).openConnection();
                        con.setConnectTimeout(20000);
                        con.setReadTimeout(60000);
                        con.setInstanceFollowRedirects(true);
                        int code = con.getResponseCode();
                        String ct = con.getContentType();
                        if (code != 200) throw new Exception("Drive HTTP " + code);
                        if (ct != null && ct.contains("text/html")) throw new Exception("Drive dosyayı vermedi (paylaşım ayarı)");
                        try (InputStream in = con.getInputStream()) {
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                f.write(buf, 0, n);
                                md.update(buf, 0, n);
                                got += n;
                                if (total > 0 && got - last > 300_000) {
                                    last = got;
                                    JSObject ev = new JSObject();
                                    ev.put("pct", Math.round(got * 100.0 / total));
                                    notifyListeners("ilerleme", ev);
                                }
                            }
                        } finally {
                            con.disconnect();
                        }
                    }
                }
                if (total > 0 && got != total) throw new Exception("İndirme eksik (" + got + "/" + total + " bayt)");
                StringBuilder hex = new StringBuilder();
                for (byte b : md.digest()) hex.append(String.format("%02x", b));
                if (want != null && !want.isEmpty() && !hex.toString().equalsIgnoreCase(want))
                    throw new Exception("İndirilen dosya doğrulanamadı (sha256 uyuşmuyor)");
                kur(out);
                JSObject r = new JSObject();
                r.put("ok", true);
                call.resolve(r);
            } catch (Exception e) {
                out.delete();
                call.reject(e.getMessage() != null ? e.getMessage() : e.toString());
            } finally {
                busy = false;
            }
        }).start();
    }

    private void kur(File apk) {
        Context c = getContext();
        Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
    }
}
