package com.hamzaamirni.qurankarim;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class ApkUpdater {

    public interface UpdateEventListener {
        void onUpdateEvent(String jsonPayload);
    }

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean PAUSE_REQUESTED = new AtomicBoolean(false);
    private static final AtomicBoolean IS_DOWNLOADING = new AtomicBoolean(false);
    private static WeakReference<UpdateEventListener> listenerRef = new WeakReference<>(null);

    private static volatile HttpURLConnection activeConn = null;

    public static void setEventListener(UpdateEventListener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    private static void emit(JSONObject obj) {
        UpdateEventListener l = listenerRef.get();
        if (l != null) {
            l.onUpdateEvent(obj.toString());
        }
    }

    private static void emitStatus(String status, int versionCode, long downloaded, long total, double speedBps, long etaSec, String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("status", status);
            obj.put("versionCode", versionCode);
            obj.put("bytesDownloaded", downloaded);
            long safeTotal = total > 0 ? Math.max(downloaded, total) : 0L;
            obj.put("totalBytes", safeTotal);
            int pct = safeTotal > 0 ? (int) Math.min(100L, (downloaded * 100L) / safeTotal) : -1;
            obj.put("percent", pct);
            obj.put("speedBps", Math.round(speedBps));
            obj.put("etaSeconds", safeTotal > 0 ? etaSec : -1L);
            obj.put("message", message != null ? message : "");
            emit(obj);
        } catch (Exception ignored) {}
    }

    public static File getUpdatesDir(Context ctx) {
        File dir = new File(ctx.getCacheDir(), "updates");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    public static File getFinalApkFile(Context ctx, int versionCode) {
        return new File(getUpdatesDir(ctx), "QuranKarim-v" + versionCode + ".apk");
    }

    public static File getPartApkFile(Context ctx, int versionCode) {
        return new File(getUpdatesDir(ctx), "QuranKarim-v" + versionCode + ".apk.part");
    }

    public static String sha256OfBytes(byte[] data) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(data);
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format(Locale.US, "%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    public static String sha256OfFile(File file) {
        try (FileInputStream fis = new FileInputStream(file)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = fis.read(buf)) > 0) {
                md.update(buf, 0, n);
            }
            byte[] digest = md.digest();
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format(Locale.US, "%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    public static String getInstalledSigningCertSha256(Context ctx) {
        try {
            PackageManager pm = ctx.getPackageManager();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo si = pi.signingInfo;
                if (si != null) {
                    Signature[] sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
                    if (sigs != null && sigs.length > 0) {
                        return sha256OfBytes(sigs[0].toByteArray());
                    }
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
                if (pi.signatures != null && pi.signatures.length > 0) {
                    return sha256OfBytes(pi.signatures[0].toByteArray());
                }
            }
        } catch (Exception ignored) {}
        return "";
    }

    private static String getArchiveSigningCertSha256(Context ctx, String apkPath) {
        try {
            PackageManager pm = ctx.getPackageManager();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo pi = pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNING_CERTIFICATES);
                if (pi == null) return "";
                SigningInfo si = pi.signingInfo;
                if (si != null) {
                    Signature[] sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
                    if (sigs != null && sigs.length > 0) {
                        return sha256OfBytes(sigs[0].toByteArray());
                    }
                }
            }
            @SuppressWarnings("deprecation")
            PackageInfo legacy = pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNATURES);
            if (legacy != null && legacy.signatures != null && legacy.signatures.length > 0) {
                return sha256OfBytes(legacy.signatures[0].toByteArray());
            }
        } catch (Exception ignored) {}
        return "";
    }

    private static boolean verifyApkIntegrityAndSignature(Context ctx, File apkFile, String expectedSha256, String expectedCertSha256) {
        if (apkFile == null || !apkFile.exists() || apkFile.length() < 100_000L) return false;

        if (expectedSha256 != null && !expectedSha256.trim().isEmpty()) {
            String actualFileSha = sha256OfFile(apkFile);
            if (!expectedSha256.trim().equalsIgnoreCase(actualFileSha)) {
                return false;
            }
        }

        PackageManager pm = ctx.getPackageManager();
        PackageInfo archiveInfo = pm.getPackageArchiveInfo(apkFile.getAbsolutePath(), 0);
        if (archiveInfo == null || !ctx.getPackageName().equals(archiveInfo.packageName)) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && archiveInfo.applicationInfo != null) {
            if (archiveInfo.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT) {
                return false;
            }
        }

        String archiveCert = getArchiveSigningCertSha256(ctx, apkFile.getAbsolutePath());
        String installedCert = getInstalledSigningCertSha256(ctx);
        if (!installedCert.isEmpty() && !archiveCert.isEmpty() && !installedCert.equalsIgnoreCase(archiveCert)) {
            return false;
        }
        if (expectedCertSha256 != null && !expectedCertSha256.trim().isEmpty() && !archiveCert.isEmpty()) {
            if (!expectedCertSha256.trim().equalsIgnoreCase(archiveCert)) {
                return false;
            }
        }
        return !archiveCert.isEmpty();
    }

    public static String getInstalledInfoJson(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? pi.getLongVersionCode() : pi.versionCode;
            JSONObject obj = new JSONObject();
            obj.put("versionCode", code);
            obj.put("versionName", pi.versionName != null ? pi.versionName : "");
            obj.put("sdkInt", Build.VERSION.SDK_INT);
            obj.put("signingCertSha256", getInstalledSigningCertSha256(ctx));
            obj.put("canInstallPackages", canRequestPackageInstalls(ctx));
            return obj.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    public static boolean canRequestPackageInstalls(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                return ctx.getPackageManager().canRequestPackageInstalls();
            } catch (Throwable ignored) {
                return false;
            }
        }
        return false;
    }

    public static void pauseDownload() {
        PAUSE_REQUESTED.set(true);
    }

    private static HttpURLConnection openHttpsWithRange(String startUrl, long existingBytes) throws Exception {
        String currentUrl = startUrl;
        for (int hops = 0; hops < 5; hops++) {
            if (!currentUrl.startsWith("https://")) {
                throw new SecurityException("Only HTTPS URLs are allowed");
            }
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("Accept-Encoding", "identity");
            if (existingBytes > 0) {
                conn.setRequestProperty("Range", "bytes=" + existingBytes + "-");
            }
            conn.connect();
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) break;
                currentUrl = new URL(url, loc).toString();
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }

    public static String getCachedDownloadStatusJson(Context ctx, int versionCode, long expectedSize, String expectedSha256, String expectedCertSha256) {
        try {
            JSONObject obj = new JSONObject();
            File finalFile = getFinalApkFile(ctx, versionCode);
            File partFile = getPartApkFile(ctx, versionCode);
            if (finalFile.exists() && verifyApkIntegrityAndSignature(ctx, finalFile, expectedSha256, expectedCertSha256)) {
                obj.put("status", "ready");
                obj.put("bytesDownloaded", finalFile.length());
                obj.put("totalBytes", finalFile.length());
                obj.put("percent", 100);
                return obj.toString();
            }
            if (partFile.exists() && partFile.length() > 0) {
                long len = partFile.length();
                long tot = expectedSize > 0 ? Math.max(len, expectedSize) : 0L;
                obj.put("status", IS_DOWNLOADING.get() ? "downloading" : "paused");
                obj.put("bytesDownloaded", len);
                obj.put("totalBytes", tot);
                obj.put("percent", tot > 0 ? (int) Math.min(99L, (len * 100L) / tot) : -1);
                return obj.toString();
            }
            obj.put("status", "idle");
            obj.put("bytesDownloaded", 0);
            obj.put("totalBytes", expectedSize);
            obj.put("percent", 0);
            return obj.toString();
        } catch (Exception e) {
            return "{\"status\":\"idle\",\"percent\":0}";
        }
    }

    public static void startDownload(final Context ctx, final String configJson) {
        if (IS_DOWNLOADING.get() && !PAUSE_REQUESTED.get()) return;
        PAUSE_REQUESTED.set(false);
        EXECUTOR.execute(() -> {
            PAUSE_REQUESTED.set(false);
            IS_DOWNLOADING.set(true);
            HttpURLConnection conn = null;
            try {
                JSONObject cfg = new JSONObject(configJson);
                int versionCode = cfg.optInt("versionCode", 0);
                String urlStr = cfg.optString("apkUrl", "").trim();
                long expectedSize = cfg.optLong("fileSizeBytes", 0L);
                String expectedSha256 = cfg.optString("sha256", "").trim();
                String expectedCertSha256 = cfg.optString("signingCertSha256", "").trim();
                int minSdk = cfg.optInt("minAndroidSdk", 26);

                if (Build.VERSION.SDK_INT < minSdk) {
                    emitStatus("error", versionCode, 0, expectedSize, 0, -1, "إصدار Android لديك أقدم من الحد الأدنى المطلوب لهذه النسخة.");
                    return;
                }
                if (!urlStr.startsWith("https://")) {
                    emitStatus("error", versionCode, 0, expectedSize, 0, -1, "تم رفض رابط غير آمن — يُسمح فقط بتحميل التحديثات عبر HTTPS.");
                    return;
                }

                // 1. Check if verified APK is already downloaded
                File finalApk = getFinalApkFile(ctx, versionCode);
                if (finalApk.exists() && verifyApkIntegrityAndSignature(ctx, finalApk, expectedSha256, expectedCertSha256)) {
                    emitStatus("ready", versionCode, finalApk.length(), finalApk.length(), 0, 0, "تم تحميل التحديث بنجاح");
                    return;
                }

                // 2. Clean older unused APK cache files
                File[] existingFiles = getUpdatesDir(ctx).listFiles();
                if (existingFiles != null) {
                    String keepFinal = finalApk.getName();
                    String keepPart = getPartApkFile(ctx, versionCode).getName();
                    for (File f : existingFiles) {
                        if (!f.getName().equals(keepFinal) && !f.getName().equals(keepPart)) {
                            f.delete();
                        }
                    }
                }

                File partFile = getPartApkFile(ctx, versionCode);
                long existingBytes = partFile.exists() ? partFile.length() : 0L;

                conn = openHttpsWithRange(urlStr, existingBytes);
                activeConn = conn;

                int code = conn.getResponseCode();
                boolean append = false;
                long totalBytes = expectedSize > 0 ? expectedSize : 0L;

                if (code == HttpURLConnection.HTTP_PARTIAL) {
                    append = true;
                    long parsedRangeTotal = 0L;
                    String contentRange = conn.getHeaderField("Content-Range");
                    if (contentRange != null && contentRange.contains("/")) {
                        try {
                            String afterSlash = contentRange.substring(contentRange.indexOf('/') + 1).trim();
                            if (!"*".equals(afterSlash)) {
                                parsedRangeTotal = Long.parseLong(afterSlash);
                            }
                        } catch (Exception ignored) {}
                    }
                    if (parsedRangeTotal > 0) {
                        totalBytes = parsedRangeTotal;
                    } else {
                        long rem = conn.getContentLengthLong();
                        if (rem > 0) totalBytes = existingBytes + rem;
                    }
                } else if (code == HttpURLConnection.HTTP_OK) {
                    append = false;
                    existingBytes = 0L;
                    long cl = conn.getContentLengthLong();
                    if (cl > 0) totalBytes = cl;
                } else if (code == 416 && existingBytes > 0) {
                    // Range already satisfied completely
                    totalBytes = existingBytes;
                } else {
                    emitStatus("error", versionCode, existingBytes, totalBytes, 0, -1, "تعذر الاتصال بخادم التحديثات (HTTP " + code + ")");
                    return;
                }

                if (code != 416) {
                    emitStatus("downloading", versionCode, existingBytes, totalBytes, 0, -1, "جارٍ تحميل التحديث، المرجو الانتظار");
                    long startTime = System.currentTimeMillis();
                    long sessionDownloaded = 0L;
                    long lastEmitMs = startTime;

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream fos = new FileOutputStream(partFile, append)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            if (PAUSE_REQUESTED.get()) {
                                fos.flush();
                                emitStatus("paused", versionCode, existingBytes, totalBytes, 0, -1, "تم إيقاف التحميل مؤقتاً مع حفظ التقدم.");
                                return;
                            }
                            fos.write(buf, 0, n);
                            existingBytes += n;
                            sessionDownloaded += n;
                            if (totalBytes > 0 && existingBytes > totalBytes) {
                                totalBytes = existingBytes;
                            }

                            long now = System.currentTimeMillis();
                            if (now - lastEmitMs >= 260L) {
                                double elapsedSec = Math.max(0.25, (now - startTime) / 1000.0);
                                double speed = sessionDownloaded / elapsedSec;
                                long remainingBytes = totalBytes > 0 ? Math.max(0L, totalBytes - existingBytes) : -1L;
                                long eta = (remainingBytes >= 0 && speed > 100) ? Math.round(remainingBytes / speed) : -1L;
                                emitStatus("downloading", versionCode, existingBytes, totalBytes, speed, eta, "جارٍ تحميل التحديث، المرجو الانتظار");
                                lastEmitMs = now;
                            }
                        }
                        fos.flush();
                        if (PAUSE_REQUESTED.get()) {
                            emitStatus("paused", versionCode, existingBytes, totalBytes, 0, -1, "تم إيقاف التحميل مؤقتاً مع حفظ التقدم.");
                            return;
                        }
                    }
                }

                // 3. Verify integrity & signing certificate
                emitStatus("verifying", versionCode, existingBytes, totalBytes > 0 ? totalBytes : existingBytes, 0, 0, "نعمل على التحقق من سلامة الملف وتوقيعه...");
                if (expectedSize > 0 && partFile.length() != expectedSize) {
                    emitStatus("error", versionCode, partFile.length(), expectedSize, 0, -1, "حجم الملف المحمّل غير مكتمل — أعد المحاولة.");
                    return;
                }
                if (!verifyApkIntegrityAndSignature(ctx, partFile, expectedSha256, expectedCertSha256)) {
                    partFile.delete();
                    emitStatus("error", versionCode, 0, expectedSize, 0, -1, "فشل التحقق الأمني (SHA-256 أو التوقيع غير متطابق). تم رفض الملف حفاظاً على أمان جهازك.");
                    return;
                }

                if (finalApk.exists()) finalApk.delete();
                if (!partFile.renameTo(finalApk)) {
                    emitStatus("error", versionCode, existingBytes, existingBytes, 0, -1, "تعذر تجهيز ملف التثبيت المؤقت.");
                    return;
                }

                emitStatus("ready", versionCode, finalApk.length(), finalApk.length(), 0, 0, "تم تحميل التحديث بنجاح");
            } catch (Exception e) {
                File p = null;
                long saved = 0L;
                try {
                    JSONObject cfg = new JSONObject(configJson);
                    int vc = cfg.optInt("versionCode", 0);
                    long exp = cfg.optLong("fileSizeBytes", 0L);
                    p = getPartApkFile(ctx, vc);
                    if (p.exists()) saved = p.length();
                    emitStatus("error", vc, saved, exp > 0 ? Math.max(saved, exp) : 0L, 0, -1, "تعذر الاتصال بالإنترنت، حاول مرة أخرى");
                } catch (Exception ignored) {
                    emitStatus("error", 0, 0, 0, 0, -1, "تعذر الاتصال بالإنترنت، حاول مرة أخرى");
                }
            } finally {
                if (activeConn != null) {
                    activeConn = null;
                }
                if (conn != null) conn.disconnect();
                IS_DOWNLOADING.set(false);
            }
        });
    }

    public static boolean installApk(Context ctx, int versionCode, String expectedSha256, String expectedCertSha256) {
        if (!canRequestPackageInstalls(ctx)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(permIntent);
                } catch (Throwable ignored) { /* ignore if permission not declared */ }
            }
            return false;
        }
        File apkFile = getFinalApkFile(ctx, versionCode);
        if (!verifyApkIntegrityAndSignature(ctx, apkFile, expectedSha256, expectedCertSha256)) {
            return false;
        }
        Uri contentUri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apkFile);
        Intent installIntent = new Intent(Intent.ACTION_VIEW);
        installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
        installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(installIntent);
        return true;
    }
}
