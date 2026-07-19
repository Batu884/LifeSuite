package com.lifesuite.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.widget.TextView;
import java.util.Calendar;

public class OverlayAlertReceiver extends BroadcastReceiver {
    private static final String CHANNEL_ID = "lifesuite_routines";

    @Override
    public void onReceive(Context context, Intent intent) {
        String title = intent.getStringExtra("title");
        String message = intent.getStringExtra("message");
        if (title == null) title = "Daily Program";
        if (message == null) message = "Scheduled routine";

        scheduleTomorrow(context, intent);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && Settings.canDrawOverlays(context)) {
            showOverlay(context, title, message);
        } else {
            showFallbackNotification(context, title, message);
        }
    }

    private void showOverlay(Context context, String title, String message) {
        PendingResult pendingResult = goAsync();
        Handler handler = new Handler(Looper.getMainLooper());
        handler.post(() -> {
            WindowManager windows = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
            View card = LayoutInflater.from(context).inflate(R.layout.overlay_alert, null, false);
            ((TextView) card.findViewById(R.id.overlay_title)).setText(title);
            ((TextView) card.findViewById(R.id.overlay_message)).setText(message);

            WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.WRAP_CONTENT,
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                    PixelFormat.TRANSLUCENT);
            params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
            params.y = 36;

            final boolean[] removed = {false};
            Runnable remove = () -> {
                if (removed[0]) return;
                removed[0] = true;
                card.animate().alpha(0f).translationY(-24f).setDuration(180).withEndAction(() -> {
                    try { windows.removeView(card); } catch (Exception ignored) { }
                    pendingResult.finish();
                }).start();
            };
            card.findViewById(R.id.overlay_close).setOnClickListener(v -> remove.run());
            card.findViewById(R.id.overlay_card).setOnClickListener(v -> {
                Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    context.startActivity(launch);
                }
                remove.run();
            });

            try {
                card.setAlpha(0f);
                card.setTranslationY(-80f);
                windows.addView(card, params);
                card.animate().alpha(1f).translationY(0f).setDuration(240).start();
                handler.postDelayed(remove, 9000);
            } catch (Exception error) {
                pendingResult.finish();
                showFallbackNotification(context, title, message);
            }
        });
    }

    private void showFallbackNotification(Context context, String title, String message) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Routine alerts", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Time-sensitive LifeSuite routine reminders");
            manager.createNotificationChannel(channel);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent content = launch == null ? null : PendingIntent.getActivity(context, 0, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);
        builder.setSmallIcon(R.drawable.ic_lifesuite_mark)
                .setContentTitle(title)
                .setContentText(message)
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setPriority(Notification.PRIORITY_HIGH)
                .setContentIntent(content);
        manager.notify((title + message).hashCode(), builder.build());
    }

    private void scheduleTomorrow(Context context, Intent source) {
        int hour = source.getIntExtra("hour", -1);
        int minute = source.getIntExtra("minute", -1);
        int requestCode = source.getIntExtra("request_code", -1);
        if (hour < 0 || minute < 0 || requestCode < 0) return;
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_YEAR, 1);
        next.set(Calendar.HOUR_OF_DAY, hour);
        next.set(Calendar.MINUTE, minute);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        PendingIntent pending = PendingIntent.getBroadcast(context, requestCode, source,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pending);
    }
}
