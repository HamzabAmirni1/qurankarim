package com.hamzaamirni.qurankarim;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.ContextCompat;

public class AdhanAlertActivity extends Activity {

    private TextView prayerTitleView;
    private TextView metaView;

    private final BroadcastReceiver stoppedReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            finish();
        }
    };

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            val,
            getResources().getDisplayMetrics()
        ));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        @SuppressWarnings("deprecation")
        int lockFlags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
            | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            | WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON;
        getWindow().addFlags(lockFlags);

        buildUi();
        updateContentFromIntent(getIntent());

        IntentFilter filter = new IntentFilter(AdhanService.BROADCAST_ADHAN_STOPPED);
        ContextCompat.registerReceiver(this, stoppedReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        updateContentFromIntent(intent);
    }

    private void buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.setPadding(dp(24), dp(36), dp(24), dp(36));

        GradientDrawable bg = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            new int[] {
                Color.parseColor("#022C22"),
                Color.parseColor("#064E3B"),
                Color.parseColor("#022C22")
            }
        );
        root.setBackground(bg);

        // Crescent Emblem
        TextView emblem = new TextView(this);
        emblem.setText("🕌");
        emblem.setTextSize(TypedValue.COMPLEX_UNIT_SP, 52);
        emblem.setGravity(Gravity.CENTER);
        emblem.setPadding(dp(20), dp(20), dp(20), dp(20));
        GradientDrawable emblemBg = new GradientDrawable();
        emblemBg.setShape(GradientDrawable.OVAL);
        emblemBg.setColor(Color.parseColor("#1EFDE68A"));
        emblemBg.setStroke(dp(2), Color.parseColor("#C89B3C"));
        emblem.setBackground(emblemBg);
        LinearLayout.LayoutParams emLp = new LinearLayout.LayoutParams(dp(110), dp(110));
        emLp.bottomMargin = dp(24);
        root.addView(emblem, emLp);

        TextView subtitle = new TextView(this);
        subtitle.setText("الله أكبر • حيّ على الصلاة");
        subtitle.setTextColor(Color.parseColor("#FDE68A"));
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        subtitle.setTypeface(Typeface.DEFAULT_BOLD);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        subLp.bottomMargin = dp(10);
        root.addView(subtitle, subLp);

        prayerTitleView = new TextView(this);
        prayerTitleView.setText("حان الآن وقت الصلاة");
        prayerTitleView.setTextColor(Color.WHITE);
        prayerTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        prayerTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        prayerTitleView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.bottomMargin = dp(10);
        root.addView(prayerTitleView, titleLp);

        metaView = new TextView(this);
        metaView.setTextColor(Color.parseColor("#D1FAE5"));
        metaView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        metaView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams metaLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        metaLp.bottomMargin = dp(38);
        root.addView(metaView, metaLp);

        // Prominent Stop Adhan Button
        TextView stopBtn = new TextView(this);
        stopBtn.setText("🔇  إيقاف الأذان  •  Stop Adhan");
        stopBtn.setTextColor(Color.WHITE);
        stopBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        stopBtn.setTypeface(Typeface.DEFAULT_BOLD);
        stopBtn.setGravity(Gravity.CENTER);
        stopBtn.setPadding(dp(24), dp(16), dp(24), dp(16));
        GradientDrawable stopBg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[] { Color.parseColor("#DC2626"), Color.parseColor("#B91C1C") }
        );
        stopBg.setCornerRadius(dp(999));
        stopBg.setStroke(dp(2), Color.parseColor("#FCA5A5"));
        stopBtn.setBackground(stopBg);
        stopBtn.setElevation(dp(8));
        stopBtn.setOnClickListener(v -> stopAdhanAndClose());
        LinearLayout.LayoutParams stopLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        stopLp.bottomMargin = dp(14);
        root.addView(stopBtn, stopLp);

        TextView openAppBtn = new TextView(this);
        openAppBtn.setText("إيقاف الأذان وفتح التطبيق");
        openAppBtn.setTextColor(Color.parseColor("#ECFDF5"));
        openAppBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        openAppBtn.setTypeface(Typeface.DEFAULT_BOLD);
        openAppBtn.setGravity(Gravity.CENTER);
        openAppBtn.setPadding(dp(20), dp(12), dp(20), dp(12));
        GradientDrawable openBg = new GradientDrawable();
        openBg.setColor(Color.parseColor("#24FFFFFF"));
        openBg.setCornerRadius(dp(999));
        openAppBtn.setBackground(openBg);
        openAppBtn.setOnClickListener(v -> {
            stopAdhanServiceOnly();
            Intent main = new Intent(this, MainActivity.class);
            main.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(main);
            finish();
        });
        root.addView(openAppBtn, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        setContentView(root);
    }

    private void updateContentFromIntent(Intent intent) {
        if (intent == null) return;
        String name = intent.getStringExtra("prayerName");
        String time = intent.getStringExtra("prayerTime");
        String city = intent.getStringExtra("city");

        if (prayerTitleView != null) {
            prayerTitleView.setText("حان الآن وقت " + (name != null && !name.isEmpty() ? name : "الصلاة"));
        }
        if (metaView != null) {
            StringBuilder sb = new StringBuilder();
            if (time != null && !time.isEmpty()) sb.append("الساعة ").append(time);
            if (city != null && !city.isEmpty()) {
                if (sb.length() > 0) sb.append(" • ");
                sb.append(city);
            }
            metaView.setText(sb.toString());
        }
    }

    private void stopAdhanServiceOnly() {
        Intent stopIntent = new Intent(this, AdhanService.class).setAction(AdhanService.ACTION_STOP_ADHAN);
        try {
            startService(stopIntent);
        } catch (Exception ignored) {}
    }

    private void stopAdhanAndClose() {
        stopAdhanServiceOnly();
        finish();
    }

    @Override
    protected void onDestroy() {
        try {
            unregisterReceiver(stoppedReceiver);
        } catch (Exception ignored) {}
        super.onDestroy();
    }
}
