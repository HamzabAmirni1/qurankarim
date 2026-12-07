package com.hamzaamirni.qurankarim;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;

public class IslamicPrefsHelper {

    public static final String PREFS_NAME = "QuranIslamicNativePrefs";

    public static final String KEY_OVERLAY_ENABLED = "overlay_enabled";
    public static final String KEY_OVERLAY_MODE = "overlay_mode"; // "interval" | "times"
    public static final String KEY_OVERLAY_INTERVAL_MIN = "overlay_interval_min";
    public static final String KEY_OVERLAY_TIMES_JSON = "overlay_times_json";
    public static final String KEY_OVERLAY_PHRASES_JSON = "overlay_phrases_json";
    public static final String KEY_OVERLAY_PHRASE_IDX = "overlay_phrase_idx";
    public static final String KEY_OVERLAY_TAP_COUNT = "overlay_tap_count";

    public static final String KEY_ADHAN_ENABLED = "adhan_enabled";
    public static final String KEY_ADHAN_PRAYERS_JSON = "adhan_prayers_json";
    public static final String KEY_ADHAN_TIMINGS_JSON = "adhan_timings_json";
    public static final String KEY_ADHAN_CITY = "adhan_city";

    private static final int OVERLAY_ALARM_REQUEST_CODE = 88101;
    private static final int ADHAN_ALARM_BASE_CODE = 88200;

    public static SharedPreferences getPrefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String[] getDefaultPhrases() {
        return new String[] {
            "أستغفر الله العظيم الذي لا إله إلا هو الحي القيوم وأتوب إليه",
            "سبحان الله وبحمده، سبحان الله العظيم",
            "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
            "لا حول ولا قوة إلا بالله العلي العظيم",
            "اللهم صلِّ وسلِّم على نبينا محمد ﷺ",
            "ربِّ اغفر لي وتب عليَّ إنك أنت التواب الرحيم"
        };
    }

    public static String getCurrentOrNextPhrase(Context ctx, boolean advance) {
        SharedPreferences prefs = getPrefs(ctx);
        List<String> list = new ArrayList<>();
        try {
            String raw = prefs.getString(KEY_OVERLAY_PHRASES_JSON, "");
            if (raw != null && !raw.isEmpty()) {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    String s = arr.optString(i, "").trim();
                    if (!s.isEmpty()) list.add(s);
                }
            }
        } catch (Exception ignored) {}
        if (list.isEmpty()) {
            Collections.addAll(list, getDefaultPhrases());
        }
        int idx = prefs.getInt(KEY_OVERLAY_PHRASE_IDX, 0);
        if (advance) {
            idx = (idx + 1) % list.size();
            prefs.edit().putInt(KEY_OVERLAY_PHRASE_IDX, idx).apply();
        }
        if (idx < 0 || idx >= list.size()) idx = 0;
        return list.get(idx);
    }

    public static int incrementOverlayTapCount(Context ctx) {
        SharedPreferences prefs = getPrefs(ctx);
        int next = prefs.getInt(KEY_OVERLAY_TAP_COUNT, 0) + 1;
        prefs.edit().putInt(KEY_OVERLAY_TAP_COUNT, next).apply();
        return next;
    }

    public static boolean canDrawOverlays(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return Settings.canDrawOverlays(ctx);
        }
        return true;
    }

    public static boolean canScheduleExact(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return am.canScheduleExactAlarms();
        }
        return true;
    }

    private static void scheduleExactSafe(AlarmManager am, long triggerAtMillis, PendingIntent pi) {
        if (am == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
        } else {
            am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
        }
    }

    public static void saveOverlayConfigAndSchedule(Context ctx, String configJson) {
        try {
            JSONObject obj = new JSONObject(configJson);
            SharedPreferences.Editor ed = getPrefs(ctx).edit();
            if (obj.has("enabled")) ed.putBoolean(KEY_OVERLAY_ENABLED, obj.optBoolean("enabled", false));
            if (obj.has("mode")) ed.putString(KEY_OVERLAY_MODE, obj.optString("mode", "interval"));
            if (obj.has("intervalMinutes")) {
                ed.putInt(KEY_OVERLAY_INTERVAL_MIN, Math.max(1, obj.optInt("intervalMinutes", 30)));
            }
            if (obj.has("times")) {
                JSONArray arr = obj.optJSONArray("times");
                ed.putString(KEY_OVERLAY_TIMES_JSON, arr != null ? arr.toString() : "[]");
            }
            if (obj.has("phrases")) {
                JSONArray arr = obj.optJSONArray("phrases");
                ed.putString(KEY_OVERLAY_PHRASES_JSON, arr != null ? arr.toString() : "[]");
            }
            ed.apply();
        } catch (Exception ignored) {}
        rescheduleOverlayAlarm(ctx);
    }

    public static void cancelOverlayAlarm(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(ctx, OverlayAlarmReceiver.class);
        intent.setAction(OverlayAlarmReceiver.ACTION_SHOW_ISTIGHFAR_OVERLAY);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            OVERLAY_ALARM_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        am.cancel(pi);
    }

    public static void rescheduleOverlayAlarm(Context ctx) {
        cancelOverlayAlarm(ctx);
        SharedPreferences prefs = getPrefs(ctx);
        if (!prefs.getBoolean(KEY_OVERLAY_ENABLED, false)) return;

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        String mode = prefs.getString(KEY_OVERLAY_MODE, "interval");
        long now = System.currentTimeMillis();
        long nextTrigger = -1L;

        if ("times".equals(mode)) {
            List<String> times = new ArrayList<>();
            try {
                JSONArray arr = new JSONArray(prefs.getString(KEY_OVERLAY_TIMES_JSON, "[\"09:00\",\"14:00\",\"20:00\"]"));
                for (int i = 0; i < arr.length(); i++) {
                    String s = arr.optString(i, "").trim();
                    if (s.contains(":")) times.add(s);
                }
            } catch (Exception ignored) {}
            if (times.isEmpty()) {
                times.add("09:00");
                times.add("14:00");
                times.add("20:00");
            }

            long earliest = Long.MAX_VALUE;
            for (String hhmm : times) {
                try {
                    String[] parts = hhmm.split(":");
                    int h = Integer.parseInt(parts[0].trim());
                    int m = Integer.parseInt(parts[1].trim());
                    Calendar cal = Calendar.getInstance();
                    cal.set(Calendar.SECOND, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    cal.set(Calendar.HOUR_OF_DAY, h);
                    cal.set(Calendar.MINUTE, m);
                    if (cal.getTimeInMillis() <= now + 5000L) {
                        cal.add(Calendar.DAY_OF_YEAR, 1);
                    }
                    if (cal.getTimeInMillis() < earliest) {
                        earliest = cal.getTimeInMillis();
                    }
                } catch (Exception ignored) {}
            }
            if (earliest != Long.MAX_VALUE) {
                nextTrigger = earliest;
            }
        }

        if (nextTrigger <= 0L) {
            int mins = Math.max(1, prefs.getInt(KEY_OVERLAY_INTERVAL_MIN, 30));
            nextTrigger = now + (mins * 60_000L);
        }

        Intent intent = new Intent(ctx, OverlayAlarmReceiver.class);
        intent.setAction(OverlayAlarmReceiver.ACTION_SHOW_ISTIGHFAR_OVERLAY);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            OVERLAY_ALARM_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        scheduleExactSafe(am, nextTrigger, pi);
    }

    public static void saveAdhanConfigAndSchedule(Context ctx, String configJson) {
        try {
            JSONObject obj = new JSONObject(configJson);
            SharedPreferences.Editor ed = getPrefs(ctx).edit();
            if (obj.has("enabled")) ed.putBoolean(KEY_ADHAN_ENABLED, obj.optBoolean("enabled", false));
            if (obj.has("prayers")) {
                JSONObject pObj = obj.optJSONObject("prayers");
                if (pObj != null) ed.putString(KEY_ADHAN_PRAYERS_JSON, pObj.toString());
            }
            if (obj.has("timings")) {
                JSONObject tObj = obj.optJSONObject("timings");
                if (tObj != null) ed.putString(KEY_ADHAN_TIMINGS_JSON, tObj.toString());
            }
            if (obj.has("city")) {
                ed.putString(KEY_ADHAN_CITY, obj.optString("city", ""));
            }
            ed.apply();
        } catch (Exception ignored) {}
        rescheduleAdhanAlarms(ctx);
    }

    public static void cancelAdhanAlarms(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (int i = 0; i < 5; i++) {
            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.setAction(AdhanAlarmReceiver.ACTION_TRIGGER_ADHAN);
            PendingIntent pi = PendingIntent.getBroadcast(
                ctx,
                ADHAN_ALARM_BASE_CODE + i,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(pi);
        }
    }

    public static void rescheduleAdhanAlarms(Context ctx) {
        cancelAdhanAlarms(ctx);
        SharedPreferences prefs = getPrefs(ctx);
        if (!prefs.getBoolean(KEY_ADHAN_ENABLED, false)) return;

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        String rawTimings = prefs.getString(KEY_ADHAN_TIMINGS_JSON, "");
        if (rawTimings == null || rawTimings.isEmpty()) return;

        String[] keys = new String[] { "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha" };
        String[] labelsAr = new String[] { "صلاة الفجر", "صلاة الظهر", "صلاة العصر", "صلاة المغرب", "صلاة العشاء" };

        try {
            JSONObject timings = new JSONObject(rawTimings);
            JSONObject enabledPrayers = new JSONObject(prefs.getString(KEY_ADHAN_PRAYERS_JSON, "{}"));
            String city = prefs.getString(KEY_ADHAN_CITY, "");
            long now = System.currentTimeMillis();

            for (int i = 0; i < keys.length; i++) {
                String k = keys[i];
                if (!enabledPrayers.optBoolean(k, true)) continue;
                String rawTime = timings.optString(k, "").trim();
                if (rawTime.isEmpty()) continue;
                String cleanTime = rawTime.split(" ")[0];
                String[] parts = cleanTime.split(":");
                if (parts.length < 2) continue;

                int hour = Integer.parseInt(parts[0].replaceAll("[^0-9]", ""));
                int min = Integer.parseInt(parts[1].replaceAll("[^0-9]", ""));

                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.SECOND, 0);
                cal.set(Calendar.MILLISECOND, 0);
                cal.set(Calendar.HOUR_OF_DAY, hour);
                cal.set(Calendar.MINUTE, min);
                if (cal.getTimeInMillis() <= now + 5000L) {
                    cal.add(Calendar.DAY_OF_YEAR, 1);
                }

                Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
                intent.setAction(AdhanAlarmReceiver.ACTION_TRIGGER_ADHAN);
                intent.putExtra("prayerKey", k);
                intent.putExtra("prayerName", labelsAr[i]);
                intent.putExtra("prayerTime", cleanTime);
                intent.putExtra("city", city);

                PendingIntent pi = PendingIntent.getBroadcast(
                    ctx,
                    ADHAN_ALARM_BASE_CODE + i,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                scheduleExactSafe(am, cal.getTimeInMillis(), pi);
            }
        } catch (Exception ignored) {}
    }
}
