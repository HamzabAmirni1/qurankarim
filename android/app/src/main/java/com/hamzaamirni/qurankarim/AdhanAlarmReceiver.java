package com.hamzaamirni.qurankarim;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

public class AdhanAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_TRIGGER_ADHAN = "com.hamzaamirni.qurankarim.ACTION_TRIGGER_ADHAN";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (IslamicPrefsHelper.getPrefs(context).getBoolean(IslamicPrefsHelper.KEY_ADHAN_ENABLED, false)) {
            Intent svc = new Intent(context, AdhanService.class);
            svc.setAction(AdhanService.ACTION_START_ADHAN);
            svc.putExtra("prayerKey", intent.getStringExtra("prayerKey"));
            svc.putExtra("prayerName", intent.getStringExtra("prayerName"));
            svc.putExtra("prayerTime", intent.getStringExtra("prayerTime"));
            svc.putExtra("city", intent.getStringExtra("city"));
            try {
                ContextCompat.startForegroundService(context, svc);
            } catch (Exception ignored) {}
        }
        IslamicPrefsHelper.rescheduleAdhanAlarms(context);
    }
}
