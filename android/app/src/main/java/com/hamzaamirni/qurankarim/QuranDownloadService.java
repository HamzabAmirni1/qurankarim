package com.hamzaamirni.qurankarim;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class QuranDownloadService extends Service {

    public static final String CHANNEL_ID = "qk_downloads_v1";
    public static final int NOTIFICATION_ID = 7702;

    public static final String ACTION_START_BATCH = "com.hamzaamirni.qurankarim.DL_START_BATCH";
    public static final String ACTION_PAUSE = "com.hamzaamirni.qurankarim.DL_PAUSE";
    public static final String ACTION_CANCEL = "com.hamzaamirni.qurankarim.DL_CANCEL";

    public interface DownloadEventListener {
        void onDownloadEvent(String jsonPayload);
    }

    private static WeakReference<DownloadEventListener> listenerRef = new WeakReference<>(null);
    private static volatile String lastSnapshotJson = "{\"active\":false,\"paused\":false,\"completed\":0,\"total\":0,\"failedCount\":0,\"overallPercent\":0,\"filePercent\":0,\"surahName\":\"\"}";

    public static void setEventListener(DownloadEventListener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    public static String getLastStateSnapshot() {
        return lastSnapshotJson;
    }

    // 0 = running, 1 = paused, 2 = cancelled
    private static final AtomicInteger abortMode = new AtomicInteger(0);
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile HttpURLConnection activeConnection = null;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "تنزيلات السور الصوتية",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("عرض نسبة التقدم عند تحميل سور القرآن الكريم");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) return START_NOT_STICKY;
        String action = intent.getAction();

        if (ACTION_PAUSE.equals(action)) {
            abortMode.set(1);
            disconnectActiveQuietly();
            return START_NOT_STICKY;
        }

        if (ACTION_CANCEL.equals(action)) {
            abortMode.set(2);
            disconnectActiveQuietly();
            return START_NOT_STICKY;
        }

        if (ACTION_START_BATCH.equals(action)) {
            String itemsJson = intent.getStringExtra("items");
            if (itemsJson == null || itemsJson.isEmpty()) {
                stopSelf();
                return START_NOT_STICKY;
            }
            abortMode.set(0);
            showProgressNotification("جاري تجهيز التحميل...", "", 0, true);
            executor.submit(() -> runQueue(itemsJson));
        }
        return START_NOT_STICKY;
    }

    private void disconnectActiveQuietly() {
        final HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try {
                new Thread(() -> {
                    try { conn.disconnect(); } catch (Exception ignored) {}
                }).start();
            } catch (Exception ignored) {}
        }
    }

    private void runQueue(String itemsJson) {
        int completed = 0;
        int failed = 0;
        int total = 0;
        String lastReciter = "";

        try {
            JSONArray arr = new JSONArray(itemsJson);
            total = arr.length();

            for (int i = 0; i < total; i++) {
                if (abortMode.get() != 0) break;

                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) {
                    failed++;
                    completed++;
                    continue;
                }

                int surahId = obj.optInt("surahId", 0);
                String surahName = obj.optString("surahName", "");
                int reciterId = obj.optInt("reciterId", 0);
                String reciterName = obj.optString("reciterName", "");
                String urlStr = obj.optString("url", "");
                String fileName = obj.optString("fileName", String.format(Locale.US, "%03d.mp3", surahId));
                lastReciter = reciterName;

                String relFolder = "IslamicApp/Quran/Reciters/Reciter_" + reciterId;
                File privateDir = new File(getFilesDir(), relFolder);
                if (!privateDir.exists()) privateDir.mkdirs();

                File destFile = new File(privateDir, fileName);
                File tmpFile = new File(privateDir, fileName + ".tmp");

                // Also check Documents/QuranKarim/<reciter>/<fileName> compatibility
                String cleanReciter = reciterName.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
                File docFile = new File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                    "QuranKarim/" + cleanReciter + "/" + fileName
                );

                if (destFile.exists() && destFile.length() > 4096) {
                    completed++;
                    emitFileDone(surahId, surahName, reciterId, reciterName, relFolder + "/" + fileName, "data", destFile.length(), urlStr, completed, total, failed);
                    continue;
                }
                if (docFile.exists() && docFile.length() > 4096) {
                    completed++;
                    emitFileDone(surahId, surahName, reciterId, reciterName, "QuranKarim/" + cleanReciter + "/" + fileName, "documents", docFile.length(), urlStr, completed, total, failed);
                    continue;
                }

                if (urlStr.isEmpty()) {
                    failed++;
                    completed++;
                    continue;
                }

                boolean downloadedOk = false;
                try {
                    if (tmpFile.exists()) tmpFile.delete();
                    URL url = new URL(urlStr);
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    activeConnection = conn;
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(20000);
                    conn.setInstanceFollowRedirects(true);
                    conn.connect();

                    int code = conn.getResponseCode();
                    if (code >= 200 && code < 300) {
                        long contentLen = conn.getContentLengthLong();
                        InputStream rawIn = conn.getInputStream();
                        BufferedInputStream in = new BufferedInputStream(rawIn);
                        FileOutputStream out = new FileOutputStream(tmpFile);

                        byte[] buf = new byte[8192];
                        long totalRead = 0;
                        int read;
                        long lastNotifyMs = 0;

                        while ((read = in.read(buf)) != -1) {
                            if (abortMode.get() != 0) break;
                            out.write(buf, 0, read);
                            totalRead += read;

                            long now = System.currentTimeMillis();
                            if (now - lastNotifyMs > 380) {
                                lastNotifyMs = now;
                                int filePct = contentLen > 0 ? (int) Math.min(99, (totalRead * 100L) / contentLen) : 0;
                                int overallPct = total > 0 ? Math.min(99, ((completed * 100) + filePct) / total) : filePct;
                                String sub = String.format(
                                    Locale.US,
                                    "%s • %d/%d • %d%% (%.1f MB)",
                                    reciterName,
                                    completed + 1,
                                    total,
                                    overallPct,
                                    totalRead / (1024.0 * 1024.0)
                                );
                                showProgressNotification("جاري تحميل سورة " + surahName, sub, overallPct, contentLen <= 0 && total == 1);
                                emitProgress(surahId, surahName, reciterId, filePct, overallPct, completed, total, failed);
                            }
                        }

                        out.flush();
                        out.close();
                        in.close();
                        conn.disconnect();
                        activeConnection = null;

                        if (abortMode.get() != 0) {
                            if (tmpFile.exists()) tmpFile.delete();
                            break;
                        }

                        if (tmpFile.exists() && tmpFile.length() > 4096 && tmpFile.renameTo(destFile)) {
                            downloadedOk = true;
                        } else {
                            if (tmpFile.exists()) tmpFile.delete();
                        }
                    } else {
                        conn.disconnect();
                        activeConnection = null;
                    }
                } catch (Exception ignored) {
                    activeConnection = null;
                    if (tmpFile.exists()) tmpFile.delete();
                }

                if (abortMode.get() != 0) break;

                if (downloadedOk) {
                    completed++;
                    emitFileDone(surahId, surahName, reciterId, reciterName, relFolder + "/" + fileName, "data", destFile.length(), urlStr, completed, total, failed);
                } else {
                    failed++;
                    completed++;
                    emitProgress(surahId, surahName, reciterId, 0, total > 0 ? (completed * 100) / total : 0, completed, total, failed);
                }
            }
        } catch (Exception ignored) {}

        int mode = abortMode.get();
        if (mode == 1) {
            emitSimpleState("paused", completed, total, failed, 0);
            stopForegroundCompat();
        } else if (mode == 2) {
            emitSimpleState("cancelled", completed, total, failed, 0);
            stopForegroundCompat();
        } else {
            emitSimpleState("batch_done", completed, total, failed, 100);
            stopForegroundCompat();
            postDoneNotification(completed - failed, total, failed, lastReciter);
        }
        stopSelf();
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    private void postDoneNotification(int okCount, int total, int failed, String reciter) {
        try {
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(this, 88, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            String title = failed == 0
                ? "اكتمل التحميل للاستماع بدون إنترنت ✓"
                : "اكتمل التحميل (" + okCount + " من " + total + ")";
            String body = (reciter != null && !reciter.isEmpty() ? reciter + " • " : "") + okCount + " سورة محفوظة بأمان";

            Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

            Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
            Notification n = b.setSmallIcon(R.drawable.ic_stat_quran)
                .setLargeIcon(largeIcon)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setColor(0xFF047857)
                .build();

            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIFICATION_ID + 1, n);
        } catch (Exception ignored) {}
    }

    private PendingIntent makeActionPending(String action, int reqCode) {
        Intent i = new Intent(this, QuranDownloadService.class).setAction(action);
        return PendingIntent.getService(this, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void showProgressNotification(String title, String body, int percent, boolean indeterminate) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(this, 89, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Action pauseAct = new Notification.Action.Builder(
            android.R.drawable.ic_media_pause,
            "إيقاف مؤقت",
            makeActionPending(ACTION_PAUSE, 201)
        ).build();

        Notification.Action cancelAct = new Notification.Action.Builder(
            android.R.drawable.ic_menu_close_clear_cancel,
            "إلغاء",
            makeActionPending(ACTION_CANCEL, 202)
        ).build();

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
        builder.setSmallIcon(R.drawable.ic_stat_quran)
            .setLargeIcon(largeIcon)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(contentPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setProgress(100, Math.max(0, Math.min(100, percent)), indeterminate)
            .setColor(0xFF047857)
            .addAction(pauseAct)
            .addAction(cancelAct);

        Notification notif = builder.build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIFICATION_ID, notif);
        }
    }

    private void emitProgress(int surahId, String surahName, int reciterId, int filePct, int overallPct, int completed, int total, int failed) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", "progress");
            obj.put("surahId", surahId);
            obj.put("surahName", surahName);
            obj.put("reciterId", reciterId);
            obj.put("filePercent", filePct);
            obj.put("overallPercent", overallPct);
            obj.put("completed", completed);
            obj.put("total", total);
            obj.put("failedCount", failed);
            try {
                JSONObject snap = new JSONObject();
                snap.put("active", true);
                snap.put("paused", false);
                snap.put("completed", completed);
                snap.put("total", total);
                snap.put("failedCount", failed);
                snap.put("overallPercent", overallPct);
                snap.put("filePercent", filePct);
                snap.put("surahName", surahName);
                lastSnapshotJson = snap.toString();
            } catch (Exception ignored) {}
            emitJson(obj.toString());
        } catch (Exception ignored) {}
    }

    private void emitFileDone(int surahId, String surahName, int reciterId, String reciterName, String relPath, String dir, long sizeBytes, String url, int completed, int total, int failed) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", "file_done");
            obj.put("surahId", surahId);
            obj.put("surahName", surahName);
            obj.put("reciterId", reciterId);
            obj.put("reciterName", reciterName);
            obj.put("relativePath", relPath);
            obj.put("directory", dir);
            obj.put("sizeBytes", sizeBytes);
            obj.put("sourceUrl", url);
            obj.put("completed", completed);
            obj.put("total", total);
            obj.put("failedCount", failed);
            try {
                JSONObject snap = new JSONObject();
                snap.put("active", completed < total);
                snap.put("paused", false);
                snap.put("completed", completed);
                snap.put("total", total);
                snap.put("failedCount", failed);
                snap.put("overallPercent", total > 0 ? (completed * 100) / total : 100);
                snap.put("filePercent", 100);
                snap.put("surahName", surahName);
                lastSnapshotJson = snap.toString();
            } catch (Exception ignored) {}
            emitJson(obj.toString());
        } catch (Exception ignored) {}
    }

    private void emitSimpleState(String type, int completed, int total, int failed, int overallPct) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", type);
            obj.put("completed", completed);
            obj.put("total", total);
            obj.put("failedCount", failed);
            obj.put("overallPercent", overallPct);
            try {
                JSONObject snap = new JSONObject();
                snap.put("active", false);
                snap.put("paused", "paused".equals(type));
                snap.put("completed", "cancelled".equals(type) ? 0 : completed);
                snap.put("total", "cancelled".equals(type) ? 0 : total);
                snap.put("failedCount", failed);
                snap.put("overallPercent", overallPct);
                snap.put("filePercent", 0);
                snap.put("surahName", "");
                lastSnapshotJson = snap.toString();
            } catch (Exception ignored) {}
            emitJson(obj.toString());
        } catch (Exception ignored) {}
    }

    private void emitJson(String json) {
        DownloadEventListener l = listenerRef.get();
        if (l != null) {
            mainHandler.post(() -> l.onDownloadEvent(json));
        }
    }

    @Override
    public void onDestroy() {
        abortMode.set(2);
        disconnectActiveQuietly();
        executor.shutdownNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
