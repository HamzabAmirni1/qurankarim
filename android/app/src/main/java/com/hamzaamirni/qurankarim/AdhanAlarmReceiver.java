package com.hamzaamirni.qurankarim;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_TRIGGER_ADHAN = "com.hamzaamirni.qurankarim.ACTION_TRIGGER_ADHAN";

    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = null;
        try {
            if (pm != null) {
                wl = pm.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "QuranKarim::AdhanReceiverWakeLock"
                );
                wl.acquire(15_000L);
            }
            if (IslamicPrefsHelper.getPrefs(context).getBoolean(IslamicPrefsHelper.KEY_ADHAN_ENABLED, false)) {
                Intent svc = new Intent(context, AdhanService.class);
                svc.setAction(AdhanService.ACTION_START_ADHAN);
                svc.putExtra("prayerKey", intent.getStringExtra("prayerKey"));
                svc.putExtra("prayerName", intent.getStringExtra("prayerName"));
                svc.putExtra("prayerTime", intent.getStringExtra("prayerTime"));
                svc.putExtra("city", intent.getStringExtra("city"));
                ContextCompat.startForegroundService(context, svc);
            }
            IslamicPrefsHelper.rescheduleAdhanAlarms(context);
        } catch (Exception ignored) {
        } finally {
            try {
                if (wl != null && wl.isHeld()) wl.release();
            } catch (Exception ignored) {}
        }
    }
}
