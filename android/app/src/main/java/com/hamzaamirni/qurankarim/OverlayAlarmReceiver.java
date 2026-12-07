package com.hamzaamirni.qurankarim;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

public class OverlayAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_SHOW_ISTIGHFAR_OVERLAY = "com.hamzaamirni.qurankarim.ACTION_SHOW_ISTIGHFAR_OVERLAY";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (IslamicPrefsHelper.getPrefs(context).getBoolean(IslamicPrefsHelper.KEY_OVERLAY_ENABLED, false)) {
            if (IslamicPrefsHelper.canDrawOverlays(context)) {
                Intent svc = new Intent(context, IstighfarOverlayService.class);
                svc.setAction(IstighfarOverlayService.ACTION_SHOW);
                try {
                    ContextCompat.startForegroundService(context, svc);
                } catch (Exception ignored) {}
            }
            IslamicPrefsHelper.rescheduleOverlayAlarm(context);
        }
    }
}
