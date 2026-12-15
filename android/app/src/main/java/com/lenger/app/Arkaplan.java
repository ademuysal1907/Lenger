package com.lenger.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Arka plan bildirim servisini yönetir; bildirimden açılan sohbeti uygulamaya iletir. */
@CapacitorPlugin(name = "Arkaplan")
public class Arkaplan extends Plugin {

    static volatile String bekleyenSohbet = null;
    static volatile String bekleyenArama = null;
    static volatile boolean bekleyenCevapla = false;

    @PluginMethod
    public void baslat(PluginCall call) {
        String uid = call.getString("uid"), refresh = call.getString("refreshToken");
        if (uid == null || refresh == null) { call.reject("oturum bilgisi eksik"); return; }
        Context c = getContext();
        SharedPreferences p = c.getSharedPreferences(BildirimServisi.PREF, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = p.edit();
        if (!uid.equals(p.getString("uid", null))) {
            ed.clear();
            ed.putLong("baslangic", System.currentTimeMillis());
        }
        ed.putString("uid", uid)
          .putString("refresh", refresh)
          .putString("apiKey", call.getString("apiKey", ""))
          .putString("projectId", call.getString("projectId", ""))
          .putBoolean("acik", true)
          .apply();
        BildirimServisi.baslat(c);
        call.resolve();
    }

    /** Sessize alınan sohbetler ({chatId: bitiş ms, -1 = her zaman}) ve bildirimde mesaj metninin gizlenmesi. */
    @PluginMethod
    public void ayarla(PluginCall call) {
        getContext().getSharedPreferences(BildirimServisi.PREF, Context.MODE_PRIVATE).edit()
                .putString("sessiz", call.getString("sessiz", "{}"))
                .putBoolean("gizli", call.getBoolean("gizli", false))
                .apply();
        call.resolve();
    }

    @PluginMethod
    public void durdur(PluginCall call) {
        Context c = getContext();
        SharedPreferences p = c.getSharedPreferences(BildirimServisi.PREF, Context.MODE_PRIVATE);
        if (call.getBoolean("cikis", false)) p.edit().clear().apply();
        else p.edit().putBoolean("acik", false).apply();
        BildirimServisi.durdur(c);
        call.resolve();
    }

    @PluginMethod
    public void bekleyen(PluginCall call) {
        JSObject r = new JSObject();
        r.put("chatId", bekleyenSohbet);
        r.put("callId", bekleyenArama);
        r.put("cevapla", bekleyenCevapla);
        bekleyenSohbet = null;
        bekleyenArama = null;
        bekleyenCevapla = false;
        call.resolve(r);
    }

    @PluginMethod
    public void pilDurum(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        JSObject r = new JSObject();
        r.put("serbest", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        call.resolve(r);
    }

    @PluginMethod
    public void pilAyari(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }
}
