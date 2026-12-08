package com.hamzaamirni.qurankarim;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class AdhanService extends Service {

    public static final String CHANNEL_ID = "qk_adhan_alarm_v2";
    public static final int NOTIFICATION_ID = 7741;

    public static final String ACTION_START_ADHAN = "com.hamzaamirni.qurankarim.ACTION_START_ADHAN";
    public static final String ACTION_STOP_ADHAN = "com.hamzaamirni.qurankarim.ACTION_STOP_ADHAN";
    public static final String BROADCAST_ADHAN_STOPPED = "com.hamzaamirni.qurankarim.BROADCAST_ADHAN_STOPPED";

    private static volatile boolean sIsPlaying = false;

    public static boolean isAdhanPlayingNow() {
        return sIsPlaying;
    }

    private MediaPlayer mediaPlayer;
    private AudioManager audioManager;
    private PowerManager.WakeLock screenWakeLock;

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createAdhanChannel();
    }

    private void createAdhanChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "تنبيه وصوت الأذان",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("تنبيه فوري بصوت الأذان مع إظهار الواجهة حتى على شاشة القفل");
            ch.setSound(null, null); // Sound is played via MediaPlayer so Stop Adhan halts it instantly
            ch.enableVibration(true);
            ch.enableLights(true);
            ch.setBypassDnd(true);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START_ADHAN;
        if (ACTION_STOP_ADHAN.equals(action)) {
            stopAdhanPlayback();
            return START_NOT_STICKY;
        }

        String prayerName = intent != null ? intent.getStringExtra("prayerName") : null;
        if (prayerName == null || prayerName.trim().isEmpty()) prayerName = "الصلاة";
        String prayerTime = intent != null ? intent.getStringExtra("prayerTime") : "";
        String city = intent != null ? intent.getStringExtra("city") : "";

        wakeUpDisplayForAdhan();
        startForegroundAdhanNotification(prayerName, prayerTime, city);
        startMediaPlayer();
        launchAlertActivity(prayerName, prayerTime, city);

        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private void wakeUpDisplayForAdhan() {
        try {
            if (screenWakeLock != null && screenWakeLock.isHeld()) {
                screenWakeLock.release();
            }
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                screenWakeLock = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK
                        | PowerManager.ACQUIRE_CAUSES_WAKEUP
                        | PowerManager.ON_AFTER_RELEASE,
                    "QuranKarim::AdhanScreenWakeLock"
                );
                screenWakeLock.acquire(35_000L);
            }
        } catch (Exception ignored) {}
    }

    private void startForegroundAdhanNotification(String prayerName, String prayerTime, String city) {
        Intent alertIntent = new Intent(this, AdhanAlertActivity.class);
        alertIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        alertIntent.putExtra("prayerName", prayerName);
        alertIntent.putExtra("prayerTime", prayerTime);
        alertIntent.putExtra("city", city);

        PendingIntent fullScreenPi = PendingIntent.getActivity(
            this,
            920,
            alertIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, AdhanService.class).setAction(ACTION_STOP_ADHAN);
        PendingIntent stopPi = PendingIntent.getService(
            this,
            921,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String sub = (prayerTime != null && !prayerTime.isEmpty() ? prayerTime : "")
            + (city != null && !city.isEmpty() ? " • " + city : "");

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        Notification.Action stopAction = new Notification.Action.Builder(
            null,
            "إيقاف الأذان",
            stopPi
        ).build();

        @SuppressWarnings("deprecation")
        Notification notif = builder
            .setSmallIcon(R.drawable.ic_stat_quran)
            .setContentTitle("🕌 حان الآن وقت " + prayerName)
            .setContentText(sub.isEmpty() ? "اضغط لإيقاف الأذان" : sub)
            .setCategory(Notification.CATEGORY_ALARM)
            .setPriority(Notification.PRIORITY_MAX)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(fullScreenPi)
            .setFullScreenIntent(fullScreenPi, true)
            .addAction(stopAction)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notif);
        }
    }

    private void launchAlertActivity(String prayerName, String prayerTime, String city) {
        try {
            Intent alertIntent = new Intent(this, AdhanAlertActivity.class);
            alertIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
            );
            alertIntent.putExtra("prayerName", prayerName);
            alertIntent.putExtra("prayerTime", prayerTime);
            alertIntent.putExtra("city", city);
            startActivity(alertIntent);
        } catch (Exception ignored) {}
    }

    private void startMediaPlayer() {
        releasePlayer();
        try {
            if (audioManager != null) {
                audioManager.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
            mediaPlayer = MediaPlayer.create(this, R.raw.adhan_makkah);
            if (mediaPlayer == null) {
                mediaPlayer = MediaPlayer.create(this, R.raw.gentle_chime);
            }
            if (mediaPlayer != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    mediaPlayer.setAudioAttributes(
                        new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    );
                }
                mediaPlayer.setOnCompletionListener(mp -> stopAdhanPlayback());
                mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                    stopAdhanPlayback();
                    return true;
                });
                mediaPlayer.start();
                sIsPlaying = true;
            }
        } catch (Exception e) {
            stopAdhanPlayback();
        }
    }

    private void releasePlayer() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
            } catch (Exception ignored) {}
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }
        if (screenWakeLock != null) {
            try {
                if (screenWakeLock.isHeld()) screenWakeLock.release();
            } catch (Exception ignored) {}
            screenWakeLock = null;
        }
        sIsPlaying = false;
    }

    public void stopAdhanPlayback() {
        releasePlayer();
        Intent stoppedBroadcast = new Intent(BROADCAST_ADHAN_STOPPED);
        stoppedBroadcast.setPackage(getPackageName());
        sendBroadcast(stoppedBroadcast);
        try {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        stopSelf();
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
