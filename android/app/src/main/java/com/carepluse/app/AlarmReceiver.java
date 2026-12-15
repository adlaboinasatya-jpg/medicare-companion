package com.carepluse.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class AlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "carepluse_medicine_alarm_v2";
    public static final int ALARM_NOTIF_ID = 7701;

    @Override
    public void onReceive(Context context, Intent intent) {
        // 1. Immediately schedule tomorrow's occurrence so 24/7 daily schedule never stops
        AlarmScheduler.scheduleNextDayFromIntent(context, intent);

        // 2. Wake CPU & locked screen
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            wakeLock = pm.newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "carepluse:alarm_wakeup"
            );
            try {
                wakeLock.acquire(15_000L);
            } catch (Exception ignored) {
            }
        }

        // 3. Build full-screen lock-screen AlarmActivity intent
        Intent alarmIntent = new Intent(context, AlarmActivity.class);
        if (intent.getExtras() != null) {
            alarmIntent.putExtras(intent.getExtras());
        }
        alarmIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
        );

        PendingIntent fullScreenPending = PendingIntent.getActivity(
            context,
            intent.getIntExtra(AlarmScheduler.EXTRA_REQUEST_CODE, 7701),
            alarmIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String medName = intent.getStringExtra(AlarmScheduler.EXTRA_MEDICINE_NAME);
        String doseLabel = intent.getStringExtra(AlarmScheduler.EXTRA_DOSE_LABEL);
        String time12h = intent.getStringExtra(AlarmScheduler.EXTRA_TIME_12H);
        if (medName == null) medName = "Your Medicine";
        if (doseLabel == null) doseLabel = "";
        if (time12h == null) time12h = "";

        ensureChannel(context);

        Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("CAREPLUSE — Time for " + medName)
            .setContentText("Take " + doseLabel + (time12h.isEmpty() ? "" : " • " + time12h))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setOngoing(true)
            .setFullScreenIntent(fullScreenPending, true)
            .setContentIntent(fullScreenPending)
            .build();

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try {
                nm.notify(ALARM_NOTIF_ID, notification);
            } catch (SecurityException ignored) {
            }
        }

        // 4. Launch AlarmActivity directly over the lock screen as well
        try {
            context.startActivity(alarmIntent);
        } catch (Exception ignored) {
        }

        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
        }
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing != null) return;

            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "CAREPLUSE Medicine Alarms",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Full-screen voice & ringtone alarms for scheduled medicines");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setBypassDnd(true);
            channel.enableVibration(true);
            // Silence notification default sound so Voice Speaks FIRST cleanly without overlap!
            channel.setSound(null, null);
            nm.createNotificationChannel(channel);
        }
    }
}
