package com.hamzaamirni.qurankarim;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import java.lang.ref.WeakReference;

public class QuranAudioService extends Service {

    public static final String CHANNEL_ID = "qk_media_playback_v1";
    public static final int NOTIFICATION_ID = 7701;

    public static final String ACTION_PLAY_URL = "com.hamzaamirni.qurankarim.ACTION_PLAY_URL";
    public static final String ACTION_PAUSE = "com.hamzaamirni.qurankarim.ACTION_PAUSE";
    public static final String ACTION_RESUME = "com.hamzaamirni.qurankarim.ACTION_RESUME";
    public static final String ACTION_TOGGLE = "com.hamzaamirni.qurankarim.ACTION_TOGGLE";
    public static final String ACTION_NEXT = "com.hamzaamirni.qurankarim.ACTION_NEXT";
    public static final String ACTION_PREV = "com.hamzaamirni.qurankarim.ACTION_PREV";
    public static final String ACTION_STOP = "com.hamzaamirni.qurankarim.ACTION_STOP";
    public static final String ACTION_SEEK = "com.hamzaamirni.qurankarim.ACTION_SEEK";
    public static final String ACTION_SET_RATE = "com.hamzaamirni.qurankarim.ACTION_SET_RATE";
    public static final String ACTION_SET_VOLUME = "com.hamzaamirni.qurankarim.ACTION_SET_VOLUME";
    public static final String ACTION_SET_LOOP = "com.hamzaamirni.qurankarim.ACTION_SET_LOOP";
    public static final String ACTION_TOGGLE_LOOP = "com.hamzaamirni.qurankarim.ACTION_TOGGLE_LOOP";

    public interface AudioEventListener {
        void onAudioEvent(String type, double currentSec, double durationSec, boolean isPlaying);
    }

    private static WeakReference<AudioEventListener> listenerRef = new WeakReference<>(null);

    public static void setEventListener(AudioEventListener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    private MediaPlayer mediaPlayer;
    private MediaSession mediaSession;
    private AudioManager audioManager;
    private WifiManager.WifiLock wifiLock;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private String currentUrl = "";
    private String currentTitle = "القرآن الكريم";
    private String currentArtist = "";
    private boolean currentOffline = false;
    private float currentRate = 1.0f;
    private float currentVolume = 1.0f;
    private boolean currentLoop = false;
    private boolean isPrepared = false;
    private boolean isPlayingState = false;

    private final Runnable progressRunnable = new Runnable() {
        @Override
        public void run() {
            if (mediaPlayer != null && isPrepared && isPlayingState) {
                try {
                    double cur = mediaPlayer.getCurrentPosition() / 1000.0;
                    double dur = Math.max(0, mediaPlayer.getDuration() / 1000.0);
                    emitEvent("progress", cur, dur, true);
                } catch (Exception ignored) {}
                handler.postDelayed(this, 1000);
            }
        }
    };

    private final AudioManager.OnAudioFocusChangeListener focusListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            pausePlayback();
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            if (mediaPlayer != null && isPrepared) {
                mediaPlayer.setVolume(Math.min(0.35f, currentVolume), Math.min(0.35f, currentVolume));
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            if (mediaPlayer != null && isPrepared) {
                mediaPlayer.setVolume(currentVolume, currentVolume);
            }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createChannel();
        initMediaSession();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "مشغل تلاوة القرآن الكريم",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("أدوات التحكم بالتلاوة من الإشعارات وشاشة القفل");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void initMediaSession() {
        mediaSession = new MediaSession(this, "QuranKarimAudioSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                resumePlayback();
            }

            @Override
            public void onPause() {
                pausePlayback();
            }

            @Override
            public void onSkipToNext() {
                emitEvent("next", 0, 0, isPlayingState);
            }

            @Override
            public void onSkipToPrevious() {
                emitEvent("prev", 0, 0, isPlayingState);
            }

            @Override
            public void onStop() {
                stopPlayback(true);
            }

            @Override
            public void onSeekTo(long pos) {
                if (mediaPlayer != null && isPrepared) {
                    mediaPlayer.seekTo((int) pos);
                    updateMediaSessionState();
                    emitProgressOnce();
                }
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) return START_NOT_STICKY;
        String action = intent.getAction();

        switch (action) {
            case ACTION_PLAY_URL: {
                String url = intent.getStringExtra("url");
                String title = intent.getStringExtra("title");
                String artist = intent.getStringExtra("artist");
                boolean offline = intent.getBooleanExtra("offline", false);
                currentRate = intent.getFloatExtra("rate", 1.0f);
                currentVolume = intent.getFloatExtra("volume", 1.0f);
                currentLoop = intent.getBooleanExtra("loop", false);

                if (title != null && !title.isEmpty()) currentTitle = "سورة " + title;
                if (artist != null) currentArtist = artist;
                currentOffline = offline;

                if (url != null && !url.isEmpty()) {
                    startNewAudio(url);
                }
                break;
            }
            case ACTION_PAUSE:
                pausePlayback();
                break;
            case ACTION_RESUME:
                resumePlayback();
                break;
            case ACTION_TOGGLE:
                if (isPlayingState) pausePlayback();
                else resumePlayback();
                break;
            case ACTION_NEXT:
                emitEvent("next", 0, 0, isPlayingState);
                break;
            case ACTION_PREV:
                emitEvent("prev", 0, 0, isPlayingState);
                break;
            case ACTION_SEEK: {
                double sec = intent.getDoubleExtra("sec", 0);
                if (mediaPlayer != null && isPrepared) {
                    mediaPlayer.seekTo((int) Math.max(0, sec * 1000));
                    updateMediaSessionState();
                    emitProgressOnce();
                }
                break;
            }
            case ACTION_SET_RATE: {
                currentRate = intent.getFloatExtra("rate", 1.0f);
                applyRate();
                break;
            }
            case ACTION_SET_VOLUME: {
                currentVolume = intent.getFloatExtra("volume", 1.0f);
                if (mediaPlayer != null && isPrepared) {
                    mediaPlayer.setVolume(currentVolume, currentVolume);
                }
                break;
            }
            case ACTION_SET_LOOP: {
                currentLoop = intent.getBooleanExtra("loop", false);
                if (mediaPlayer != null) {
                    try {
                        mediaPlayer.setLooping(false);
                    } catch (Exception ignored) {}
                }
                showForegroundNotification();
                break;
            }
            case ACTION_TOGGLE_LOOP: {
                currentLoop = !currentLoop;
                if (mediaPlayer != null) {
                    try {
                        mediaPlayer.setLooping(false);
                    } catch (Exception ignored) {}
                }
                showForegroundNotification();
                emitEvent("loop", currentLoop ? 1.0 : 0.0, getDurSec(), isPlayingState);
                break;
            }
            case ACTION_STOP:
                stopPlayback(true);
                break;
        }
        return START_NOT_STICKY;
    }

    private void startNewAudio(String url) {
        currentUrl = url;
        releasePlayer();
        isPrepared = false;
        isPlayingState = false;

        showForegroundNotification();

        if (audioManager != null) {
            audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }

        try {
            if (url.startsWith("http")) {
                acquireWifiLock();
            } else {
                releaseWifiLock();
            }
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            mediaPlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .build()
            );
            mediaPlayer.setDataSource(getApplicationContext(), Uri.parse(url));
            mediaPlayer.setLooping(false);

            mediaPlayer.setOnPreparedListener(mp -> {
                isPrepared = true;
                mp.setVolume(currentVolume, currentVolume);
                applyRate();
                mp.start();
                isPlayingState = true;
                updateMediaSessionMetadata();
                updateMediaSessionState();
                showForegroundNotification();
                emitProgressOnce();
                emitEvent("play", 0, Math.max(0, mp.getDuration() / 1000.0), true);
                handler.removeCallbacks(progressRunnable);
                handler.post(progressRunnable);
            });

            mediaPlayer.setOnCompletionListener(mp -> {
                if (currentLoop) {
                    try {
                        mp.seekTo(0);
                        mp.start();
                        isPlayingState = true;
                        updateMediaSessionState();
                        emitEvent("play", 0, Math.max(0, mp.getDuration() / 1000.0), true);
                    } catch (Exception ignored) {
                        startNewAudio(currentUrl);
                    }
                    return;
                }
                isPlayingState = false;
                handler.removeCallbacks(progressRunnable);
                updateMediaSessionState();
                showForegroundNotification();
                double dur = 0;
                try { dur = Math.max(0, mp.getDuration() / 1000.0); } catch (Exception ignored) {}
                emitEvent("ended", dur, dur, false);
            });

            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                isPrepared = false;
                isPlayingState = false;
                handler.removeCallbacks(progressRunnable);
                updateMediaSessionState();
                emitEvent("error", 0, 0, false);
                return true;
            });

            mediaPlayer.prepareAsync();
        } catch (Exception e) {
            isPrepared = false;
            isPlayingState = false;
            emitEvent("error", 0, 0, false);
        }
    }

    private void applyRate() {
        if (mediaPlayer != null && isPrepared) {
            try {
                PlaybackParams params = mediaPlayer.getPlaybackParams();
                params.setSpeed(Math.max(0.5f, Math.min(2.0f, currentRate)));
                mediaPlayer.setPlaybackParams(params);
            } catch (Exception ignored) {}
        }
    }

    private void pausePlayback() {
        if (mediaPlayer != null && isPrepared && mediaPlayer.isPlaying()) {
            mediaPlayer.pause();
        }
        isPlayingState = false;
        handler.removeCallbacks(progressRunnable);
        updateMediaSessionState();
        showForegroundNotification();
        emitProgressOnce();
        emitEvent("pause", getCurSec(), getDurSec(), false);
    }

    private void resumePlayback() {
        if (mediaPlayer != null && isPrepared) {
            if (audioManager != null) {
                audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }
            mediaPlayer.start();
            isPlayingState = true;
            updateMediaSessionState();
            showForegroundNotification();
            handler.removeCallbacks(progressRunnable);
            handler.post(progressRunnable);
            emitEvent("play", getCurSec(), getDurSec(), true);
        } else if (!currentUrl.isEmpty()) {
            startNewAudio(currentUrl);
        }
    }

    private void stopPlayback(boolean notifyClient) {
        handler.removeCallbacks(progressRunnable);
        isPlayingState = false;
        isPrepared = false;
        releasePlayer();
        if (audioManager != null) {
            audioManager.abandonAudioFocus(focusListener);
        }
        updateMediaSessionState();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        if (notifyClient) {
            emitEvent("stop", 0, 0, false);
        }
        stopSelf();
    }

    private void releasePlayer() {
        releaseWifiLock();
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
            } catch (Exception ignored) {}
            try {
                mediaPlayer.reset();
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }
    }

    private void acquireWifiLock() {
        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    wifiLock = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "QuranKarimWifiAudioLock");
                    wifiLock.setReferenceCounted(false);
                }
            }
            if (wifiLock != null && !wifiLock.isHeld()) {
                wifiLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseWifiLock() {
        try {
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
            }
        } catch (Exception ignored) {}
    }

    private double getCurSec() {
        if (mediaPlayer == null || !isPrepared) return 0;
        try { return Math.max(0, mediaPlayer.getCurrentPosition() / 1000.0); } catch (Exception e) { return 0; }
    }

    private double getDurSec() {
        if (mediaPlayer == null || !isPrepared) return 0;
        try { return Math.max(0, mediaPlayer.getDuration() / 1000.0); } catch (Exception e) { return 0; }
    }

    private void emitProgressOnce() {
        emitEvent("progress", getCurSec(), getDurSec(), isPlayingState);
    }

    private void emitEvent(String type, double cur, double dur, boolean playing) {
        AudioEventListener listener = listenerRef.get();
        if (listener != null) {
            handler.post(() -> listener.onAudioEvent(type, cur, dur, playing));
        }
    }

    private void updateMediaSessionMetadata() {
        if (mediaSession == null) return;
        long durMs = (long) (getDurSec() * 1000);
        String sub = currentArtist + (currentOffline ? " • بدون إنترنت" : " • بث مباشر");
        Bitmap art = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
        mediaSession.setMetadata(
            new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, sub)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "القرآن الكريم")
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durMs)
                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art)
                .build()
        );
    }

    private void updateMediaSessionState() {
        if (mediaSession == null) return;
        int state = isPlayingState ? PlaybackState.STATE_PLAYING : (isPrepared ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_STOPPED);
        long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SEEK_TO
            | PlaybackState.ACTION_STOP;

        PlaybackState pbState = new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, (long) (getCurSec() * 1000), isPlayingState ? currentRate : 0f)
            .build();
        mediaSession.setPlaybackState(pbState);
    }

    private PendingIntent makeActionIntent(String action, int reqCode) {
        Intent i = new Intent(this, QuranAudioService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    private void showForegroundNotification() {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            this,
            90,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
        String subtitle = (currentArtist != null && !currentArtist.isEmpty() ? currentArtist : "القرآن الكريم")
            + (currentOffline ? " • بدون إنترنت" : " • مباشر")
            + (currentLoop ? " • تكرار السورة" : "");

        Notification.Action prevAction = new Notification.Action.Builder(
            R.drawable.ic_notif_prev,
            "السابق",
            makeActionIntent(ACTION_PREV, 101)
        ).build();

        Notification.Action toggleAction = new Notification.Action.Builder(
            isPlayingState ? R.drawable.ic_notif_pause : R.drawable.ic_notif_play,
            isPlayingState ? "إيقاف مؤقت" : "تشغيل",
            makeActionIntent(ACTION_TOGGLE, 102)
        ).build();

        Notification.Action nextAction = new Notification.Action.Builder(
            R.drawable.ic_notif_next,
            "التالي",
            makeActionIntent(ACTION_NEXT, 103)
        ).build();

        Notification.Action loopAction = new Notification.Action.Builder(
            currentLoop ? R.drawable.ic_notif_repeat_on : R.drawable.ic_notif_repeat,
            currentLoop ? "التكرار مفعّل" : "تكرار السورة",
            makeActionIntent(ACTION_TOGGLE_LOOP, 105)
        ).build();

        Notification.Action stopAction = new Notification.Action.Builder(
            R.drawable.ic_notif_close,
            "إغلاق",
            makeActionIntent(ACTION_STOP, 104)
        ).build();

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        builder
            .setSmallIcon(R.drawable.ic_stat_quran)
            .setLargeIcon(largeIcon)
            .setContentTitle(currentTitle)
            .setContentText(subtitle)
            .setContentIntent(contentPending)
            .setOngoing(isPlayingState)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setColor(0xFF047857)
            .addAction(prevAction)
            .addAction(toggleAction)
            .addAction(nextAction)
            .addAction(loopAction)
            .addAction(stopAction)
            .setStyle(
                new Notification.MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            );

        Notification notif = builder.build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notif);
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(progressRunnable);
        releasePlayer();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
