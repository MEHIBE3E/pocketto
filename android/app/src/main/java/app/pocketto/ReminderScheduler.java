package app.pocketto;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * SharedPreferences snapshot + AlarmManager scheduling used by the Capacitor
 * plugin, alarm receiver, boot receiver, and home-screen widget.
 */
public final class ReminderScheduler {
    public static final String PREFS = "pocketto_native";
    public static final String KEY_SNAPSHOT = "reminders_snapshot";
    public static final String CHANNEL_ID = "pocketto-reminders";
    public static final String EXTRA_ID = "reminderId";
    public static final String EXTRA_NOTIFY_ID = "notifyId";

    private ReminderScheduler() {}

    public static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized JSONArray readSnapshot(Context context) {
        String raw = prefs(context).getString(KEY_SNAPSHOT, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException ex) {
            return new JSONArray();
        }
    }

    public static synchronized void writeSnapshot(Context context, JSONArray items) {
        prefs(context).edit().putString(KEY_SNAPSHOT, items.toString()).apply();
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.reminder_channel_name),
                NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.reminder_channel_desc));
        manager.createNotificationChannel(channel);
    }

    public static boolean canScheduleExact(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return alarms != null && alarms.canScheduleExactAlarms();
    }

    public static synchronized void replaceAndSchedule(Context context, JSONArray items) {
        JSONArray previous = readSnapshot(context);
        cancelAll(context, previous);
        JSONArray normalized = advancePastDue(items, System.currentTimeMillis());
        writeSnapshot(context, normalized);
        scheduleAll(context, normalized);
        PockettoWidgetProvider.refreshAll(context);
    }

    public static synchronized void rescheduleFromStore(Context context) {
        JSONArray current = readSnapshot(context);
        JSONArray normalized = advancePastDue(current, System.currentTimeMillis());
        writeSnapshot(context, normalized);
        cancelAll(context, current);
        scheduleAll(context, normalized);
        PockettoWidgetProvider.refreshAll(context);
    }

    public static synchronized JSONObject findById(Context context, String id) {
        JSONArray items = readSnapshot(context);
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row != null && id.equals(row.optString("id"))) return row;
        }
        return null;
    }

    public static synchronized void onAlarmFired(Context context, String id) {
        JSONArray items = readSnapshot(context);
        JSONArray nextItems = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) continue;
            if (!id.equals(row.optString("id"))) {
                nextItems.put(row);
                continue;
            }
            String repeat = row.optString("repeat", "none");
            boolean repeating = "daily".equals(repeat) || "weekly".equals(repeat) || "weekdays".equals(repeat);
            if (repeating && !row.optBoolean("done", false)) {
                long nextAt = nextOccurrence(row.optLong("atEpochMs", now), repeat, now);
                try {
                    row.put("atEpochMs", nextAt);
                    row.put("whenLabel", formatWhen(nextAt));
                    row.put("done", false);
                } catch (JSONException ignored) {
                    /* keep previous fields */
                }
                nextItems.put(row);
                scheduleOne(context, row);
            } else {
                try {
                    row.put("done", true);
                } catch (JSONException ignored) {
                    /* keep previous fields */
                }
                nextItems.put(row);
                cancelAlarm(context, row.optInt("notifyId", 0));
            }
        }
        writeSnapshot(context, nextItems);
        PockettoWidgetProvider.refreshAll(context);
    }

    static JSONArray advancePastDue(JSONArray items, long now) {
        JSONArray next = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) continue;
            if (row.optBoolean("done", false)) {
                next.put(row);
                continue;
            }
            String repeat = row.optString("repeat", "none");
            long at = row.optLong("atEpochMs", 0L);
            boolean repeating = "daily".equals(repeat) || "weekly".equals(repeat) || "weekdays".equals(repeat);
            if (repeating && at > 0L && at <= now) {
                long advanced = nextOccurrence(at, repeat, now);
                try {
                    row.put("atEpochMs", advanced);
                    row.put("whenLabel", formatWhen(advanced));
                } catch (JSONException ignored) {
                    /* keep previous fields */
                }
            }
            next.put(row);
        }
        return next;
    }

    static long nextOccurrence(long fromEpochMs, String repeat, long now) {
        Calendar date = Calendar.getInstance();
        date.setTimeInMillis(fromEpochMs);
        advanceOnce(date, repeat);
        while (date.getTimeInMillis() <= now) {
            advanceOnce(date, repeat);
        }
        return date.getTimeInMillis();
    }

    private static void advanceOnce(Calendar date, String repeat) {
        if ("weekly".equals(repeat)) {
            date.add(Calendar.DATE, 7);
            return;
        }
        if ("weekdays".equals(repeat)) {
            do {
                date.add(Calendar.DATE, 1);
            } while (date.get(Calendar.DAY_OF_WEEK) == Calendar.SATURDAY
                    || date.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY);
            return;
        }
        date.add(Calendar.DATE, 1);
    }

    private static String formatWhen(long epochMs) {
        return java.text.DateFormat.getDateTimeInstance(java.text.DateFormat.SHORT, java.text.DateFormat.SHORT)
                .format(new java.util.Date(epochMs));
    }

    private static void scheduleAll(Context context, JSONArray items) {
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) continue;
            if (row.optBoolean("done", false)) continue;
            if (row.optLong("atEpochMs", 0L) <= now) continue;
            scheduleOne(context, row);
        }
    }

    static void scheduleOne(Context context, JSONObject row) {
        int notifyId = row.optInt("notifyId", 0);
        long at = row.optLong("atEpochMs", 0L);
        if (notifyId <= 0 || at <= 0L) return;
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        PendingIntent pending = alarmIntent(context, row.optString("id"), notifyId);
        try {
            if (canScheduleExact(context)) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                } else {
                    alarms.setExact(AlarmManager.RTC_WAKEUP, at, pending);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
            } else {
                alarms.set(AlarmManager.RTC_WAKEUP, at, pending);
            }
        } catch (SecurityException ex) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
            } else {
                alarms.set(AlarmManager.RTC_WAKEUP, at, pending);
            }
        }
    }

    private static void cancelAll(Context context, JSONArray items) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) continue;
            int notifyId = row.optInt("notifyId", 0);
            if (notifyId > 0 && seen.add(notifyId)) cancelAlarm(context, notifyId);
        }
    }

    static void cancelAlarm(Context context, int notifyId) {
        if (notifyId <= 0) return;
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        PendingIntent pending = alarmIntent(context, "", notifyId);
        alarms.cancel(pending);
        pending.cancel();
    }

    static void cancelOne(Context context, int notifyId) {
        cancelAlarm(context, notifyId);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(notifyId);
    }

    private static PendingIntent alarmIntent(Context context, String reminderId, int notifyId) {
        Intent intent = new Intent(context, ReminderAlarmReceiver.class);
        intent.setAction("app.pocketto.REMINDER_ALARM");
        intent.putExtra(EXTRA_ID, reminderId);
        intent.putExtra(EXTRA_NOTIFY_ID, notifyId);
        return PendingIntent.getBroadcast(
                context,
                notifyId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static List<JSONObject> snapshotList(Context context) {
        JSONArray items = readSnapshot(context);
        List<JSONObject> list = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row != null) list.add(row);
        }
        return list;
    }
}
