package com.hamzaamirni.qurankarim;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.ViewParent;
import android.webkit.JavascriptInterface;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import java.util.Locale;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private View insetsTarget;
    private QuranAudioService.AudioEventListener audioEventListener;
    private QuranDownloadService.DownloadEventListener downloadEventListener;
    private ApkUpdater.UpdateEventListener apkUpdateEventListener;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        if (getBridge() != null && getBridge().getWebView() != null) {
            ViewParent parent = getBridge().getWebView().getParent();
            insetsTarget = (parent instanceof View) ? (View) parent : getBridge().getWebView();

            ViewCompat.setOnApplyWindowInsetsListener(insetsTarget, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.ime()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(insetsTarget);

            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setDark(final boolean isDark) {
                    runOnUiThread(() -> applySystemBarTheme(isDark));
                }

                @JavascriptInterface
                public void openNotificationSettings() {
                    runOnUiThread(() -> {
                        try {
                            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                            startActivity(intent);
                        } catch (Exception e) {
                            openAppDetails();
                        }
                    });
                }

                @JavascriptInterface
                public void openAppBatterySettings() {
                    runOnUiThread(() -> openAppDetails());
                }

                @JavascriptInterface
                public void openXiaomiAutoStart() {
                    runOnUiThread(() -> {
                        try {
                            Intent intent = new Intent();
                            intent.setComponent(new ComponentName(
                                "com.miui.securitycenter",
                                "com.miui.permcenter.autostart.AutoStartManagementActivity"
                            ));
                            startActivity(intent);
                        } catch (Exception e) {
                            openAppDetails();
                        }
                    });
                }

                @JavascriptInterface
                public boolean isXiaomiDevice() {
                    String mfg = Build.MANUFACTURER != null ? Build.MANUFACTURER.toLowerCase() : "";
                    return mfg.contains("xiaomi") || mfg.contains("redmi") || mfg.contains("poco");
                }

                @JavascriptInterface
                public void triggerLightVibration() {
                    runOnUiThread(() -> {
                        try {
                            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                            if (am != null && am.getRingerMode() == AudioManager.RINGER_MODE_SILENT) {
                                return;
                            }
                            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                            if (v != null && v.hasVibrator()) {
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    v.vibrate(VibrationEffect.createOneShot(110, VibrationEffect.DEFAULT_AMPLITUDE));
                                } else {
                                    v.vibrate(110);
                                }
                            }
                        } catch (Exception ignored) {}
                    });
                }
            }, "QuranAndroidSystem");

            audioEventListener = (type, currentSec, durationSec, isPlaying) -> runOnUiThread(() -> {
                if (getBridge() == null || getBridge().getWebView() == null) return;
                String js = String.format(
                    Locale.US,
                    "window.__onQuranNativeAudioEvent && window.__onQuranNativeAudioEvent({type:'%s',currentTime:%.3f,duration:%.3f,isPlaying:%s});",
                    type, currentSec, durationSec, isPlaying ? "true" : "false"
                );
                getBridge().getWebView().evaluateJavascript(js, null);
            });
            QuranAudioService.setEventListener(audioEventListener);

            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void play(String url, String title, String artist, boolean offline, double rate, double volume, boolean loop) {
                    Intent i = new Intent(MainActivity.this, QuranAudioService.class);
                    i.setAction(QuranAudioService.ACTION_PLAY_URL);
                    i.putExtra("url", url);
                    i.putExtra("title", title);
                    i.putExtra("artist", artist);
                    i.putExtra("offline", offline);
                    i.putExtra("rate", (float) rate);
                    i.putExtra("volume", (float) volume);
                    i.putExtra("loop", loop);
                    ContextCompat.startForegroundService(MainActivity.this, i);
                }

                @JavascriptInterface
                public void pause() {
                    startService(new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_PAUSE));
                }

                @JavascriptInterface
                public void resume() {
                    startService(new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_RESUME));
                }

                @JavascriptInterface
                public void stop() {
                    startService(new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_STOP));
                }

                @JavascriptInterface
                public void seekTo(double sec) {
                    Intent i = new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_SEEK);
                    i.putExtra("sec", sec);
                    startService(i);
                }

                @JavascriptInterface
                public void setRate(double rate) {
                    Intent i = new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_SET_RATE);
                    i.putExtra("rate", (float) rate);
                    startService(i);
                }

                @JavascriptInterface
                public void setVolume(double volume) {
                    Intent i = new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_SET_VOLUME);
                    i.putExtra("volume", (float) volume);
                    startService(i);
                }

                @JavascriptInterface
                public void setLoop(boolean loop) {
                    Intent i = new Intent(MainActivity.this, QuranAudioService.class).setAction(QuranAudioService.ACTION_SET_LOOP);
                    i.putExtra("loop", loop);
                    startService(i);
                }
            }, "QuranNativeAudio");

            downloadEventListener = jsonPayload -> runOnUiThread(() -> {
                if (getBridge() == null || getBridge().getWebView() == null) return;
                String js = "window.__onQuranDownloadEvent && window.__onQuranDownloadEvent(" + jsonPayload + ");";
                getBridge().getWebView().evaluateJavascript(js, null);
            });
            QuranDownloadService.setEventListener(downloadEventListener);

            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void startBatch(String itemsJson) {
                    Intent i = new Intent(MainActivity.this, QuranDownloadService.class);
                    i.setAction(QuranDownloadService.ACTION_START_BATCH);
                    i.putExtra("items", itemsJson);
                    ContextCompat.startForegroundService(MainActivity.this, i);
                }

                @JavascriptInterface
                public void pause() {
                    startService(new Intent(MainActivity.this, QuranDownloadService.class).setAction(QuranDownloadService.ACTION_PAUSE));
                }

                @JavascriptInterface
                public void cancel() {
                    startService(new Intent(MainActivity.this, QuranDownloadService.class).setAction(QuranDownloadService.ACTION_CANCEL));
                }

                @JavascriptInterface
                public String getStatusSnapshot() {
                    return QuranDownloadService.getLastStateSnapshot();
                }
            }, "QuranNativeDownloader");

            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean canDrawOverlays() {
                    return IslamicPrefsHelper.canDrawOverlays(MainActivity.this);
                }

                @JavascriptInterface
                public void requestOverlayPermission() {
                    runOnUiThread(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                                Intent intent = new Intent(
                                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                    Uri.parse("package:" + getPackageName())
                                );
                                startActivity(intent);
                            }
                        } catch (Exception e) {
                            openAppDetails();
                        }
                    });
                }

                @JavascriptInterface
                public boolean canScheduleExactAlarms() {
                    return IslamicPrefsHelper.canScheduleExact(MainActivity.this);
                }

                @JavascriptInterface
                public void requestExactAlarmPermission() {
                    runOnUiThread(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                Intent intent = new Intent(
                                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                    Uri.parse("package:" + getPackageName())
                                );
                                startActivity(intent);
                            }
                        } catch (Exception e) {
                            openAppDetails();
                        }
                    });
                }

                @JavascriptInterface
                public boolean canUseFullScreenIntent() {
                    if (Build.VERSION.SDK_INT >= 34) {
                        android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
                        return nm == null || nm.canUseFullScreenIntent();
                    }
                    return true;
                }

                @JavascriptInterface
                public void requestFullScreenIntentPermission() {
                    runOnUiThread(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= 34) {
                                Intent intent = new Intent(
                                    Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                                    Uri.parse("package:" + getPackageName())
                                );
                                startActivity(intent);
                            } else {
                                openAppDetails();
                            }
                        } catch (Exception e) {
                            openAppDetails();
                        }
                    });
                }

                @JavascriptInterface
                public void configureOverlay(String configJson) {
                    IslamicPrefsHelper.saveOverlayConfigAndSchedule(MainActivity.this, configJson);
                }

                @JavascriptInterface
                public void showOverlayNow(String dhikrText) {
                    if (!IslamicPrefsHelper.canDrawOverlays(MainActivity.this)) {
                        requestOverlayPermission();
                        return;
                    }
                    Intent svc = new Intent(MainActivity.this, IstighfarOverlayService.class);
                    svc.setAction(IstighfarOverlayService.ACTION_SHOW);
                    if (dhikrText != null) svc.putExtra("dhikrText", dhikrText);
                    ContextCompat.startForegroundService(MainActivity.this, svc);
                }

                @JavascriptInterface
                public void hideOverlayNow() {
                    Intent svc = new Intent(MainActivity.this, IstighfarOverlayService.class);
                    svc.setAction(IstighfarOverlayService.ACTION_HIDE);
                    startService(svc);
                }

                @JavascriptInterface
                public int getOverlayTapCount() {
                    return IslamicPrefsHelper.getPrefs(MainActivity.this)
                        .getInt(IslamicPrefsHelper.KEY_OVERLAY_TAP_COUNT, 0);
                }

                @JavascriptInterface
                public void configureAdhan(String configJson) {
                    IslamicPrefsHelper.saveAdhanConfigAndSchedule(MainActivity.this, configJson);
                }

                @JavascriptInterface
                public void testAdhanAlert(String prayerName, String prayerTime, String city) {
                    Intent svc = new Intent(MainActivity.this, AdhanService.class);
                    svc.setAction(AdhanService.ACTION_START_ADHAN);
                    svc.putExtra("prayerName", prayerName != null && !prayerName.isEmpty() ? prayerName : "صلاة المغرب");
                    svc.putExtra("prayerTime", prayerTime != null ? prayerTime : "");
                    svc.putExtra("city", city != null ? city : "");
                    ContextCompat.startForegroundService(MainActivity.this, svc);
                }

                @JavascriptInterface
                public void stopAdhanNow() {
                    Intent svc = new Intent(MainActivity.this, AdhanService.class);
                    svc.setAction(AdhanService.ACTION_STOP_ADHAN);
                    startService(svc);
                }

                @JavascriptInterface
                public boolean isAdhanPlaying() {
                    return AdhanService.isAdhanPlayingNow();
                }
            }, "QuranAndroidOverlays");

            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean isPlayStore() {
                    return BuildConfig.IS_PLAY_STORE;
                }
            }, "QuranBuildInfo");

            if (!BuildConfig.IS_PLAY_STORE) {
                apkUpdateEventListener = jsonPayload -> runOnUiThread(() -> {
                    if (getBridge() == null || getBridge().getWebView() == null) return;
                    String js = "window.__onQuranApkUpdateEvent && window.__onQuranApkUpdateEvent(" + jsonPayload + ");";
                    getBridge().getWebView().evaluateJavascript(js, null);
                });
                ApkUpdater.setEventListener(apkUpdateEventListener);

                getBridge().getWebView().addJavascriptInterface(new Object() {
                    @JavascriptInterface
                    public String getInstalledInfo() {
                        return ApkUpdater.getInstalledInfoJson(MainActivity.this);
                    }

                    @JavascriptInterface
                    public boolean canRequestPackageInstalls() {
                        return ApkUpdater.canRequestPackageInstalls(MainActivity.this);
                    }

                    @JavascriptInterface
                    public String getCachedStatus(int versionCode, long expectedSize, String expectedSha256, String expectedCertSha256) {
                        return ApkUpdater.getCachedDownloadStatusJson(
                            MainActivity.this,
                            versionCode,
                            expectedSize,
                            expectedSha256,
                            expectedCertSha256
                        );
                    }

                    @JavascriptInterface
                    public void startDownload(String configJson) {
                        ApkUpdater.startDownload(MainActivity.this, configJson);
                    }

                    @JavascriptInterface
                    public void pauseDownload() {
                        ApkUpdater.pauseDownload();
                    }

                    @JavascriptInterface
                    public boolean installApk(int versionCode, String expectedSha256, String expectedCertSha256) {
                        return ApkUpdater.installApk(
                            MainActivity.this,
                            versionCode,
                            expectedSha256,
                            expectedCertSha256
                        );
                    }
                }, "QuranApkUpdater");
            }
        }

        // Paint initial cold-start surface emerald so dark mode never flashes a black frame before WebView loads
        int emeraldLaunch = Color.parseColor("#065f46");
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(emeraldLaunch);
        }
        if (insetsTarget != null) {
            insetsTarget.setBackgroundColor(emeraldLaunch);
        }
        getWindow().getDecorView().setBackgroundColor(emeraldLaunch);
        WindowInsetsControllerCompat initCtrl = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        initCtrl.setAppearanceLightStatusBars(false);
        initCtrl.setAppearanceLightNavigationBars(false);
    }

    private void openAppDetails() {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getPackageName(), null));
            startActivity(intent);
        } catch (Exception ignored) {}
    }

    private void applySystemBarTheme(boolean isDark) {
        int bgColor = isDark ? Color.parseColor("#07130f") : Color.parseColor("#f7fbf9");
        if (insetsTarget != null) {
            insetsTarget.setBackgroundColor(bgColor);
        }
        View decorView = getWindow().getDecorView();
        decorView.setBackgroundColor(bgColor);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decorView);
        controller.setAppearanceLightStatusBars(!isDark);
        controller.setAppearanceLightNavigationBars(!isDark);
    }
}
