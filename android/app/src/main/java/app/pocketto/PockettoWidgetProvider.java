package app.pocketto;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/**
 * Home-screen widget with quick actions for New chat and Voice.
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

        views.setOnClickPendingIntent(
                R.id.widget_btn_new,
                deepLinkPendingIntent(context, appWidgetId, 1, "pocketto://new"));
        views.setOnClickPendingIntent(
                R.id.widget_btn_voice,
                deepLinkPendingIntent(context, appWidgetId, 2, "pocketto://voice"));

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static PendingIntent deepLinkPendingIntent(
            Context context, int appWidgetId, int requestCode, String uri) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uri));
        intent.setClass(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        // Unique request codes so PendingIntents are not collapsed across buttons/widgets.
        int code = appWidgetId * 10 + requestCode;
        return PendingIntent.getActivity(
                context,
                code,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
