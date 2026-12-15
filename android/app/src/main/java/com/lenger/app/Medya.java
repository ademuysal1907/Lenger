package com.lenger.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

/**
 * Fotoğraf / videoyu telefonun galerisine kaydeder (Pictures/Lenger, Movies/Lenger).
 * Büyük dosyalar köprüyü tıkamasın diye parça parça gelir: baslat → ekle (base64, 4'ün katı) … → bitir.
 */
@CapacitorPlugin(name = "Medya", permissions = {
    @Permission(alias = "depolama", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
})
public class Medya extends Plugin {

    private File gecici(String id) { return new File(getContext().getCacheDir(), "kaydet_" + id); }

    @PluginMethod
    public void baslat(PluginCall call) {
        String id = UUID.randomUUID().toString();
        File f = gecici(id);
        f.delete();
        JSObject r = new JSObject();
        r.put("id", id);
        call.resolve(r);
    }

    @PluginMethod
    public void ekle(PluginCall call) {
        String id = call.getString("id"), veri = call.getString("veri");
        if (id == null || veri == null) { call.reject("eksik"); return; }
        try (FileOutputStream out = new FileOutputStream(gecici(id), true)) {
            out.write(Base64.decode(veri, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) { call.reject("Yazılamadı: " + e.getMessage()); }
    }

    @PluginMethod
    public void bitir(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("depolama") != PermissionState.GRANTED) {
            requestPermissionForAlias("depolama", call, "izinSonrasi");
            return;
        }
        kaydet(call);
    }

    @PermissionCallback
    private void izinSonrasi(PluginCall call) {
        if (getPermissionState("depolama") != PermissionState.GRANTED) {
            gecici(call.getString("id", "")).delete();
            call.reject("Depolama izni verilmedi");
            return;
        }
        kaydet(call);
    }

    @PluginMethod
    public void iptal(PluginCall call) {
        gecici(call.getString("id", "")).delete();
        call.resolve();
    }

    private void kaydet(PluginCall call) {
        String id = call.getString("id");
        String ad = call.getString("ad", "Lenger_" + System.currentTimeMillis());
        String mime = call.getString("mime", "image/jpeg");
        File kaynak = gecici(id == null ? "" : id);
        if (!kaynak.exists()) { call.reject("Dosya bulunamadı"); return; }
        boolean video = mime.startsWith("video/");
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, ad);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Lenger");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri koleksiyon = video
                    ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                Uri uri = cr.insert(koleksiyon, v);
                if (uri == null) throw new Exception("Galeri kaydı oluşturulamadı");
                try (InputStream in = new FileInputStream(kaynak); OutputStream out = cr.openOutputStream(uri)) {
                    kopyala(in, out);
                } catch (Exception e) { cr.delete(uri, null, null); throw e; }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, v, null, null);
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES), "Lenger");
                dir.mkdirs();
                File hedef = new File(dir, ad);
                try (InputStream in = new FileInputStream(kaynak); OutputStream out = new FileOutputStream(hedef)) { kopyala(in, out); }
                MediaScannerConnection.scanFile(getContext(), new String[] { hedef.getAbsolutePath() }, new String[] { mime }, null);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Kaydedilemedi: " + e.getMessage());
        } finally {
            kaynak.delete();
        }
    }

    private static void kopyala(InputStream in, OutputStream out) throws Exception {
        if (out == null) throw new Exception("Dosya açılamadı");
        byte[] b = new byte[64 * 1024];
        int n;
        while ((n = in.read(b)) > 0) out.write(b, 0, n);
    }
}
