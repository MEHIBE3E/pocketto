package app.pocketto;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Internal Capacitor bridge for reminder snapshots. Voice and share methods
 * can be added here in later Pocketto 1.3 steps.
 */
@CapacitorPlugin(name = "PockettoNative")
public class PockettoNativePlugin extends Plugin {

    @PluginMethod
    public void syncReminders(PluginCall call) {
        JSArray items = call.getArray("items", new JSArray());
        JSONArray snapshot = new JSONArray();
        try {
            for (int i = 0; i < items.length(); i++) {
                JSONObject row = items.optJSONObject(i);
                if (row == null) continue;
                snapshot.put(normalize(row));
            }
        } catch (Exception ex) {
            call.reject("Could not read reminder snapshot", ex);
            return;
        }
        ReminderScheduler.ensureChannel(getContext());
        ReminderScheduler.replaceAndSchedule(getContext(), snapshot);
        call.resolve();
    }

    @PluginMethod
    public void getReminderSnapshot(PluginCall call) {
        JSArray items = new JSArray();
        for (JSONObject row : ReminderScheduler.snapshotList(getContext())) {
            items.put(row);
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestExactAlarmPermission(PluginCall call) {
        JSObject ret = new JSObject();
        boolean granted = ReminderScheduler.canScheduleExact(getContext());
        if (!granted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(intent);
            } catch (Exception ignored) {
                /* Settings screen is optional; inexact fallback still works. */
            }
        }
        ret.put("granted", granted);
        call.resolve(ret);
    }

    private JSONObject normalize(JSONObject row) throws Exception {
        JSONObject next = new JSONObject();
        next.put("id", row.optString("id"));
        next.put("notifyId", row.optInt("notifyId"));
        next.put("title", row.optString("title"));
        next.put("atEpochMs", row.optLong("atEpochMs"));
        next.put("repeat", row.optString("repeat", "none"));
        next.put("whenLabel", row.optString("whenLabel"));
        next.put("done", row.optBoolean("done"));
        return next;
    }
}
