package app.pocketto;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Home-screen widget with up to 3 upcoming reminders plus New chat and Voice.
 */
public class PockettoWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new android.content.ComponentName(context, PockettoWidgetProvider.class));
        for (int appWidgetId : ids) {
            updateAppWidget(context, manager, appWidgetId);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocketto_widget);
        List<JSONObject> open = openReminders(context);
        List<JSONObject> upcoming = open.size() > 3 ? open.subList(0, 3) : open;
        int todayCount = todayCount(open);

        views.setTextViewText(R.id.widget_count, context.getString(R.string.widget_today_count, todayCount));
        PendingIntent openReminders = deepLinkPendingIntent(context, appWidgetId, 3, "pocketto://reminders");
        views.setOnClickPendingIntent(R.id.widget_list, openReminders);
        views.setOnClickPendingIntent(R.id.widget_header, openReminders);
        views.setOnClickPendingIntent(R.id.widget_empty, openReminders);

        if (upcoming.isEmpty()) {
            views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
            views.setViewVisibility(R.id.widget_row_1, View.GONE);
            views.setViewVisibility(R.id.widget_row_2, View.GONE);
            views.setViewVisibility(R.id.widget_row_3, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_empty, View.GONE);
            bindRow(context, views, upcoming, 0, R.id.widget_row_1, R.id.widget_dot_1, R.id.widget_title_1, R.id.widget_when_1, openReminders);
            bindRow(context, views, upcoming, 1, R.id.widget_row_2, R.id.widget_dot_2, R.id.widget_title_2, R.id.widget_when_2, openReminders);
            bindRow(context, views, upcoming, 2, R.id.widget_row_3, R.id.widget_dot_3, R.id.widget_title_3, R.id.widget_when_3, openReminders);
        }

        views.setOnClickPendingIntent(
                R.id.widget_btn_new,
                deepLinkPendingIntent(context, appWidgetId, 1, "pocketto://new"));
        views.setOnClickPendingIntent(
                R.id.widget_btn_voice,
                deepLinkPendingIntent(context, appWidgetId, 2, "pocketto://voice"));

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static void bindRow(
            Context context,
            RemoteViews views,
            List<JSONObject> upcoming,
            int index,
            int rowId,
            int dotId,
            int titleId,
            int whenId,
            PendingIntent openReminders) {
        if (index >= upcoming.size()) {
            views.setViewVisibility(rowId, View.GONE);
            return;
        }
        JSONObject row = upcoming.get(index);
        long at = row.optLong("atEpochMs", 0L);
        boolean overdue = at > 0L && at < System.currentTimeMillis();
        views.setViewVisibility(rowId, View.VISIBLE);
        views.setTextViewText(titleId, row.optString("title"));
        views.setTextViewText(whenId, formatWhen(row));
        views.setInt(dotId, "setBackgroundResource", overdue ? R.drawable.widget_dot_danger : R.drawable.widget_dot);
        views.setOnClickPendingIntent(rowId, openReminders);
    }

    private static List<JSONObject> openReminders(Context context) {
        JSONArray snapshot = ReminderScheduler.readSnapshot(context);
        List<JSONObject> items = new ArrayList<>();
        for (int i = 0; i < snapshot.length(); i++) {
            JSONObject row = snapshot.optJSONObject(i);
            if (row == null || row.optBoolean("done", false)) continue;
            if ("shortcut".equals(row.optString("kind", "reminder"))) continue;
            items.add(row);
        }
        Collections.sort(items, new Comparator<JSONObject>() {
            @Override
            public int compare(JSONObject left, JSONObject right) {
                return Long.compare(left.optLong("atEpochMs", Long.MAX_VALUE), right.optLong("atEpochMs", Long.MAX_VALUE));
            }
        });
        return items;
    }

    private static int todayCount(List<JSONObject> upcoming) {
        Calendar today = Calendar.getInstance();
        int count = 0;
        for (JSONObject row : upcoming) {
            long at = row.optLong("atEpochMs", 0L);
            if (at <= 0L) continue;
            Calendar stamp = Calendar.getInstance();
            stamp.setTimeInMillis(at);
            if (stamp.get(Calendar.YEAR) == today.get(Calendar.YEAR)
                    && stamp.get(Calendar.DAY_OF_YEAR) == today.get(Calendar.DAY_OF_YEAR)) {
                count += 1;
            } else if (at < System.currentTimeMillis()) {
                count += 1;
            }
        }
        return count;
    }

    private static String formatWhen(JSONObject row) {
        long at = row.optLong("atEpochMs", 0L);
        if (at <= 0L) return row.optString("whenLabel");
        Calendar stamp = Calendar.getInstance();
        stamp.setTimeInMillis(at);
        Calendar today = Calendar.getInstance();
        if (stamp.get(Calendar.YEAR) == today.get(Calendar.YEAR)
                && stamp.get(Calendar.DAY_OF_YEAR) == today.get(Calendar.DAY_OF_YEAR)) {
            return DateFormat.getTimeInstance(DateFormat.SHORT).format(stamp.getTime());
        }
        return DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(stamp.getTime());
    }

    private static PendingIntent deepLinkPendingIntent(
            Context context, int appWidgetId, int requestCode, String uri) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uri));
        intent.setClass(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int code = appWidgetId * 10 + requestCode;
        return PendingIntent.getActivity(
                context,
                code,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
