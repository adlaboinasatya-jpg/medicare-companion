package com.carepluse.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AlarmScheduler {
    public static final String EXTRA_REQUEST_CODE = "req_code";
    public static final String EXTRA_MEDICINE_ID = "med_id";
    public static final String EXTRA_MEDICINE_NAME = "med_name";
    public static final String EXTRA_DOSE_LABEL = "dose_label";
    public static final String EXTRA_MEAL_LABEL = "meal_label";
    public static final String EXTRA_SPOKEN_TEXT = "spoken_text";
    public static final String EXTRA_TIME_HHMM = "time_hhmm";
    public static final String EXTRA_TIME_12H = "time_12h";
    public static final String EXTRA_PATIENT_NAME = "patient_name";
    public static final String EXTRA_FAMILY_NAME = "family_name";
    public static final String EXTRA_FAMILY_PHONE = "family_phone";
    public static final String EXTRA_LANGUAGE = "language";
    public static final String EXTRA_VOICE_NAME = "voice_name";
    public static final String EXTRA_PITCH = "pitch";
    public static final String EXTRA_RATE = "rate";

    private AlarmScheduler() {}

    public static int syncAndScheduleAll(Context context, String configJson) {
        AlarmStore.saveConfigJson(context, configJson);
        return rescheduleAll(context);
    }

    public static int rescheduleAll(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return 0;

        // Cancel previously scheduled alarms cleanly
        JSONArray oldIds = AlarmStore.getScheduledIds(context);
        for (int i = 0; i < oldIds.length(); i++) {
            int reqCode = oldIds.optInt(i, -1);
            if (reqCode != -1) {
                Intent cancelIntent = new Intent(context, AlarmReceiver.class);
                PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    reqCode,
                    cancelIntent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (pi != null) {
                    alarmManager.cancel(pi);
                    pi.cancel();
                }
            }
        }

        String raw = AlarmStore.getConfigJson(context);
        if (raw == null || raw.trim().isEmpty()) {
            AlarmStore.saveScheduledIds(context, new JSONArray());
            return 0;
        }

        JSONArray newIds = new JSONArray();
        try {
            JSONObject root = new JSONObject(raw);
            String patientName = root.optString("patientName", "Patient");
            String familyName = root.optString("familyName", "Family");
            String familyPhone = root.optString("familyPhone", "");
            String language = root.optString("language", "en");
            String voiceName = root.optString("voiceName", "");
            float pitch = (float) root.optDouble("pitch", 1.0);
            float rate = (float) root.optDouble("rate", 0.95);

            JSONArray alarms = root.optJSONArray("alarms");
            if (alarms == null) {
                AlarmStore.saveScheduledIds(context, newIds);
                return 0;
            }

            for (int i = 0; i < alarms.length(); i++) {
                JSONObject item = alarms.optJSONObject(i);
                if (item == null) continue;

                String medId = item.optString("medicineId", "");
                String medName = item.optString("medicineName", "Medicine");
                String doseLabel = item.optString("doseLabel", "1 Tablet");
                String mealLabel = item.optString("mealLabel", "");
                String spokenText = item.optString("spokenText", "");
                String timeHHMM = item.optString("timeHHMM", "08:00");
                String time12h = item.optString("time12h", timeHHMM);

                int[] hm = parseHHMM(timeHHMM);
                if (hm == null) continue;

                int reqCode = Math.abs((medId + "__" + timeHHMM).hashCode()) % 900000 + 1000;
                long triggerAtMillis = computeNextTriggerMillis(hm[0], hm[1], false);

                Intent intent = new Intent(context, AlarmReceiver.class);
                intent.putExtra(EXTRA_REQUEST_CODE, reqCode);
                intent.putExtra(EXTRA_MEDICINE_ID, medId);
                intent.putExtra(EXTRA_MEDICINE_NAME, medName);
                intent.putExtra(EXTRA_DOSE_LABEL, doseLabel);
                intent.putExtra(EXTRA_MEAL_LABEL, mealLabel);
                intent.putExtra(EXTRA_SPOKEN_TEXT, spokenText);
                intent.putExtra(EXTRA_TIME_HHMM, timeHHMM);
                intent.putExtra(EXTRA_TIME_12H, time12h);
                intent.putExtra(EXTRA_PATIENT_NAME, patientName);
                intent.putExtra(EXTRA_FAMILY_NAME, familyName);
                intent.putExtra(EXTRA_FAMILY_PHONE, familyPhone);
                intent.putExtra(EXTRA_LANGUAGE, language);
                intent.putExtra(EXTRA_VOICE_NAME, voiceName);
                intent.putExtra(EXTRA_PITCH, pitch);
                intent.putExtra(EXTRA_RATE, rate);

                scheduleSingleExact(context, alarmManager, reqCode, triggerAtMillis, intent);
                newIds.put(reqCode);
            }
        } catch (Exception ignored) {
        }

        AlarmStore.saveScheduledIds(context, newIds);
        return newIds.length();
    }

    public static void scheduleNextDayFromIntent(Context context, Intent sourceIntent) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null || sourceIntent == null) return;

        int reqCode = sourceIntent.getIntExtra(EXTRA_REQUEST_CODE, 2001);
        String timeHHMM = sourceIntent.getStringExtra(EXTRA_TIME_HHMM);
        int[] hm = parseHHMM(timeHHMM);
        if (hm == null) return;

        long nextDayMillis = computeNextTriggerMillis(hm[0], hm[1], true);
        Intent nextIntent = new Intent(context, AlarmReceiver.class);
        if (sourceIntent.getExtras() != null) {
            nextIntent.putExtras(sourceIntent.getExtras());
        }
        scheduleSingleExact(context, alarmManager, reqCode, nextDayMillis, nextIntent);
    }

    private static void scheduleSingleExact(
        Context context,
        AlarmManager alarmManager,
        int reqCode,
        long triggerAtMillis,
        Intent broadcastIntent
    ) {
        PendingIntent operation = PendingIntent.getBroadcast(
            context,
            reqCode,
            broadcastIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(context, MainActivity.class);
        PendingIntent showPending = PendingIntent.getActivity(
            context,
            reqCode + 50000,
            showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
                return;
            }
            AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAtMillis, showPending);
            alarmManager.setAlarmClock(info, operation);
        } catch (SecurityException e) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
        }
    }

    private static int[] parseHHMM(String hhmm) {
        if (hhmm == null || !hhmm.contains(":")) return null;
        String[] parts = hhmm.split(":");
        if (parts.length != 2) return null;
        try {
            int h = Integer.parseInt(parts[0].trim());
            int m = Integer.parseInt(parts[1].trim());
            if (h < 0 || h > 23 || m < 0 || m > 59) return null;
            return new int[] { h, m };
        } catch (Exception e) {
            return null;
        }
    }

    private static long computeNextTriggerMillis(int hour, int minute, boolean forceTomorrow) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        long now = System.currentTimeMillis();
        if (forceTomorrow || cal.getTimeInMillis() <= now + 3000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }
        return cal.getTimeInMillis();
    }
}
