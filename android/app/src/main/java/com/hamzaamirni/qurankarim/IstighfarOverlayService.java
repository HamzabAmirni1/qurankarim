package com.hamzaamirni.qurankarim;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

public class IstighfarOverlayService extends Service {

    public static final String CHANNEL_ID = "qk_istighfar_overlay_v1";
    public static final int NOTIFICATION_ID = 7731;

    public static final String ACTION_SHOW = "com.hamzaamirni.qurankarim.ACTION_OVERLAY_SHOW";
    public static final String ACTION_HIDE = "com.hamzaamirni.qurankarim.ACTION_OVERLAY_HIDE";

    private WindowManager windowManager;
    private View overlayView;
    private WindowManager.LayoutParams layoutParams;
    private TextView phraseTextView;
    private TextView counterBadgeView;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        createNotificationChannel();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "نافذة الاستغفار المنبثقة",
                NotificationManager.IMPORTANCE_MIN
            );
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void startForegroundMinimal() {
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent openPi = PendingIntent.getActivity(
            this,
            901,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        Notification notif = builder
            .setSmallIcon(R.drawable.ic_stat_quran)
            .setContentTitle("تذكير الاستغفار")
            .setContentText("النافذة المنبثقة لذكر الله نشطة")
            .setContentIntent(openPi)
            .setOngoing(true)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION_ID, notif);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_SHOW;
        if (ACTION_HIDE.equals(action)) {
            removeOverlay();
            stopSelf();
            return START_NOT_STICKY;
        }

        startForegroundMinimal();

        if (!IslamicPrefsHelper.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        String customText = intent != null ? intent.getStringExtra("dhikrText") : null;
        String phrase = (customText != null && !customText.trim().isEmpty())
            ? customText.trim()
            : IslamicPrefsHelper.getCurrentOrNextPhrase(this, true);

        showOrUpdateOverlay(phrase);
        return START_NOT_STICKY;
    }

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            val,
            getResources().getDisplayMetrics()
        ));
    }

    private void showOrUpdateOverlay(String phrase) {
        if (overlayView != null) {
            if (phraseTextView != null) phraseTextView.setText(phrase);
            updateCounterLabel(IslamicPrefsHelper.getPrefs(this).getInt(IslamicPrefsHelper.KEY_OVERLAY_TAP_COUNT, 0));
            return;
        }

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;

        layoutParams = new WindowManager.LayoutParams(
            Math.min(getResources().getDisplayMetrics().widthPixels - dp(28), dp(340)),
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        layoutParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        layoutParams.x = 0;
        layoutParams.y = dp(90);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        GradientDrawable cardBg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[] { Color.parseColor("#043D2B"), Color.parseColor("#065F46") }
        );
        cardBg.setCornerRadius(dp(18));
        cardBg.setStroke(dp(1), Color.parseColor("#C89B3C"));
        card.setBackground(cardBg);
        card.setElevation(dp(10));

        // Top Bar: Badge + Counter + Close button
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView badge = new TextView(this);
        badge.setText("🌿 ذكر واستغفار");
        badge.setTextColor(Color.parseColor("#FDE68A"));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        topRow.addView(badge, badgeLp);

        counterBadgeView = new TextView(this);
        int currentCount = IslamicPrefsHelper.getPrefs(this).getInt(IslamicPrefsHelper.KEY_OVERLAY_TAP_COUNT, 0);
        updateCounterLabel(currentCount);
        counterBadgeView.setTextColor(Color.parseColor("#FFFFFF"));
        counterBadgeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        counterBadgeView.setTypeface(Typeface.DEFAULT_BOLD);
        counterBadgeView.setPadding(dp(8), dp(3), dp(8), dp(3));
        GradientDrawable countBg = new GradientDrawable();
        countBg.setColor(Color.parseColor("#1AFFFFFF"));
        countBg.setCornerRadius(dp(99));
        counterBadgeView.setBackground(countBg);
        topRow.addView(counterBadgeView);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor("#FFFFFF"));
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        closeBtn.setTypeface(Typeface.DEFAULT_BOLD);
        closeBtn.setGravity(Gravity.CENTER);
        closeBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        LinearLayout.LayoutParams closeLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        closeLp.setMarginStart(dp(8));
        closeBtn.setOnClickListener(v -> {
            removeOverlay();
            stopSelf();
        });
        topRow.addView(closeBtn, closeLp);

        card.addView(topRow);

        // Main Dhikr Phrase
        phraseTextView = new TextView(this);
        phraseTextView.setText(phrase);
        phraseTextView.setTextColor(Color.WHITE);
        phraseTextView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        phraseTextView.setTypeface(Typeface.DEFAULT_BOLD);
        phraseTextView.setGravity(Gravity.CENTER);
        phraseTextView.setLineSpacing(dp(4), 1.0f);
        LinearLayout.LayoutParams phraseLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        phraseLp.topMargin = dp(10);
        phraseLp.bottomMargin = dp(12);
        card.addView(phraseTextView, phraseLp);

        // Action Row: Count (+1) + Next + Dismiss
        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.CENTER);

        TextView countBtn = new TextView(this);
        countBtn.setText("اضغط للعدّ (+1)");
        countBtn.setTextColor(Color.parseColor("#022C22"));
        countBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        countBtn.setTypeface(Typeface.DEFAULT_BOLD);
        countBtn.setGravity(Gravity.CENTER);
        countBtn.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable countBtnBg = new GradientDrawable();
        countBtnBg.setColor(Color.parseColor("#FDE68A"));
        countBtnBg.setCornerRadius(dp(99));
        countBtn.setBackground(countBtnBg);
        countBtn.setOnClickListener(v -> {
            int updated = IslamicPrefsHelper.incrementOverlayTapCount(this);
            updateCounterLabel(updated);
            vibrateShort();
        });
        LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.4f);
        btnRow.addView(countBtn, cLp);

        TextView nextBtn = new TextView(this);
        nextBtn.setText("ذكر آخر ↻");
        nextBtn.setTextColor(Color.WHITE);
        nextBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        nextBtn.setTypeface(Typeface.DEFAULT_BOLD);
        nextBtn.setGravity(Gravity.CENTER);
        nextBtn.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable secBg = new GradientDrawable();
        secBg.setColor(Color.parseColor("#24FFFFFF"));
        secBg.setCornerRadius(dp(99));
        nextBtn.setBackground(secBg);
        nextBtn.setOnClickListener(v -> {
            String nextPhrase = IslamicPrefsHelper.getCurrentOrNextPhrase(this, true);
            if (phraseTextView != null) phraseTextView.setText(nextPhrase);
        });
        LinearLayout.LayoutParams nLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        nLp.setMarginStart(dp(6));
        btnRow.addView(nextBtn, nLp);

        TextView hideBtn = new TextView(this);
        hideBtn.setText("إخفاء");
        hideBtn.setTextColor(Color.parseColor("#FCA5A5"));
        hideBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        hideBtn.setTypeface(Typeface.DEFAULT_BOLD);
        hideBtn.setGravity(Gravity.CENTER);
        hideBtn.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable hideBg = new GradientDrawable();
        hideBg.setColor(Color.parseColor("#26DC2626"));
        hideBg.setCornerRadius(dp(99));
        hideBtn.setBackground(hideBg);
        hideBtn.setOnClickListener(v -> {
            removeOverlay();
            stopSelf();
        });
        LinearLayout.LayoutParams hLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        hLp.setMarginStart(dp(6));
        btnRow.addView(hideBtn, hLp);

        card.addView(btnRow);

        // Make floating window draggable by its card background
        card.setOnTouchListener(new View.OnTouchListener() {
            private int initialX, initialY;
            private float initialTouchX, initialTouchY;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (layoutParams == null || windowManager == null) return false;
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        initialX = layoutParams.x;
                        initialY = layoutParams.y;
                        initialTouchX = event.getRawX();
                        initialTouchY = event.getRawY();
                        return false;
                    case MotionEvent.ACTION_MOVE:
                        layoutParams.x = initialX + (int) (event.getRawX() - initialTouchX);
                        layoutParams.y = initialY + (int) (event.getRawY() - initialTouchY);
                        try {
                            windowManager.updateViewLayout(overlayView, layoutParams);
                        } catch (Exception ignored) {}
                        return true;
                    default:
                        return false;
                }
            }
        });

        overlayView = card;
        try {
            windowManager.addView(overlayView, layoutParams);
        } catch (Exception e) {
            overlayView = null;
            stopSelf();
        }
    }

    private void updateCounterLabel(int count) {
        if (counterBadgeView != null) {
            counterBadgeView.setText("العداد: " + count);
        }
    }

    private void vibrateShort() {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(22, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(22);
                }
            }
        } catch (Exception ignored) {}
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {}
            overlayView = null;
        }
    }

    @Override
    public void onDestroy() {
        removeOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
