package com.lenger.app;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Guncelleme.class);
        registerPlugin(Arkaplan.class);
        registerPlugin(Arama.class);
        registerPlugin(Medya.class);
        registerPlugin(Kilit.class);
        super.onCreate(savedInstanceState);
        BildirimServisi.kanallar(this);
        EdgeToEdge.enable(this);
        sohbetIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        sohbetIntent(intent);
    }

    private void sohbetIntent(Intent i) {
        if (i == null) return;
        String id = i.getStringExtra("chatId");
        if (id != null) { Arkaplan.bekleyenSohbet = id; i.removeExtra("chatId"); }
        String call = i.getStringExtra("callId");
        if (call != null) {
            Arkaplan.bekleyenArama = call;
            Arkaplan.bekleyenCevapla = i.getBooleanExtra("cevapla", false);
            i.removeExtra("callId"); i.removeExtra("cevapla");
            Arama.gelenIptal(this, call);
            // Gelen arama ekranı kilit ekranının üstünde de görünsün (arama bitince Arama.bitir kapatır)
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            // Uygulama zaten açıksa JS'e haber ver
            if (getBridge() != null) getBridge().triggerJSEvent("lengerArama", "window");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        BildirimServisi.onTop = true;
    }

    @Override
    public void onPause() {
        BildirimServisi.onTop = false;
        super.onPause();
    }
}
