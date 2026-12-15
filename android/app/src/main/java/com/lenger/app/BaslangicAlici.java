package com.lenger.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Telefon açılınca ya da uygulama güncellenince arka plan bildirim servisini yeniden başlatır. */
public class BaslangicAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent != null ? intent.getAction() : null;
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        if (BildirimServisi.oturumVar(c)) BildirimServisi.baslat(c);
    }
}
