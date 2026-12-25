package app.pocketto;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

/**
 * Fires even when the app process is dead: show a notification, then advance
 * repeating reminders and refresh the widget from SharedPreferences.
 */
public class ReminderAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String reminderId = intent.getStringExtra(ReminderScheduler.EXTRA_ID);
        int notifyId = intent.getIntExtra(ReminderScheduler.EXTRA_NOTIFY_ID, 0);
        if (reminderId == null || reminderId.isEmpty() || notifyId <= 0) return;

        JSONObject row = ReminderScheduler.findById(context, reminderId);
        String title = row != null ? row.optString("title", "Pocketto") : "Pocketto";
        String whenLabel = row != null ? row.optString("whenLabel", "") : "";

        ReminderScheduler.ensureChannel(context);
        Intent open;
        boolean shortcut = row != null && "shortcut".equals(row.optString("kind", "reminder"));
        if (shortcut) {
            String shortcutId = row.optString("shortcutId", reminderId.replace("shortcut:", ""));
            open = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("pocketto://shortcut/" + shortcutId));
            open.setClass(context, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        } else {
            open = new Intent(context, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            open.putExtra(ReminderScheduler.EXTRA_ID, reminderId);
        }
        PendingIntent tap = PendingIntent.getActivity(
                context,
                notifyId,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, ReminderScheduler.CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(whenLabel.isEmpty() ? context.getString(R.string.reminder_channel_name) : whenLabel)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(tap);

        try {
            NotificationManagerCompat.from(context).notify(notifyId, builder.build());
        } catch (SecurityException ignored) {
            /* POST_NOTIFICATIONS may be denied; still advance repeating alarms. */
        }

        ReminderScheduler.onAlarmFired(context, reminderId);
    }
}
