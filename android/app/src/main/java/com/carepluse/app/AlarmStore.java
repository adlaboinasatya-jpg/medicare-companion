package com.carepluse.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AlarmStore {
    private static final String PREFS_NAME = "carepluse_native_alarms";
    private static final String KEY_CONFIG_JSON = "alarm_config_json";
    private static final String KEY_PENDING_EVENTS = "pending_events_json";
    private static final String KEY_ALARM_IDS = "scheduled_alarm_ids";

    private AlarmStore() {}

    public static void saveConfigJson(Context context, String json) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_CONFIG_JSON, json == null ? "" : json).apply();
    }

    public static String getConfigJson(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_CONFIG_JSON, "");
    }

    public static void saveScheduledIds(Context context, JSONArray ids) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_ALARM_IDS, ids.toString()).apply();
    }

    public static JSONArray getScheduledIds(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALARM_IDS, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static void appendPendingEvent(
        Context context,
        String medicineId,
        String scheduledTime,
        String status,
        String actionAt,
        String alertMessage,
        boolean smsSent
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING_EVENTS, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            JSONObject ev = new JSONObject();
            ev.put("medicineId", medicineId);
            ev.put("scheduledTime", scheduledTime);
            ev.put("status", status);
            ev.put("actionAt", actionAt);
            ev.put("alertMessage", alertMessage == null ? "" : alertMessage);
            ev.put("smsSent", smsSent);
            arr.put(ev);
            prefs.edit().putString(KEY_PENDING_EVENTS, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    public static String consumePendingEvents(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING_EVENTS, "[]");
        prefs.edit().putString(KEY_PENDING_EVENTS, "[]").apply();
        return raw;
    }
}
