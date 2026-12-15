package com.lenger.app;

import android.app.KeyguardManager;
import android.content.Context;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager.Authenticators;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Uygulama kilidi: telefonun parmak izi / yüz tanıma / ekran kilidiyle doğrulama. */
@CapacitorPlugin(name = "Kilit")
public class Kilit extends Plugin {

    /** Başarılıysa {yok:false}; telefonda ekran kilidi hiç yoksa {yok:true}; vazgeçilirse reddeder. */
    @PluginMethod
    public void dogrula(PluginCall call) {
        KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) { call.resolve(new JSObject().put("yok", true)); return; }
        getActivity().runOnUiThread(() -> {
            try {
                BiometricPrompt bp = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult r) {
                                call.resolve(new JSObject().put("yok", false));
                            }
                            @Override public void onAuthenticationError(int kod, @NonNull CharSequence mesaj) {
                                call.reject(mesaj.toString(), String.valueOf(kod));
                            }
                        });
                bp.authenticate(new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(call.getString("baslik", "Lenger"))
                        .setSubtitle(call.getString("alt", ""))
                        .setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK | Authenticators.DEVICE_CREDENTIAL)
                        .build());
            } catch (Exception e) { call.reject(e.getMessage()); }
        });
    }

    /** Son uygulamalar ekranında içerik görünmesin (Android 13+). */
    @PluginMethod
    public void gizle(PluginCall call) {
        boolean acik = call.getBoolean("acik", false);
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 33) getActivity().setRecentsScreenshotEnabled(!acik);
            call.resolve();
        });
    }
}
