package app.pocketto;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

/**
 * Capacitor entry activity. Keeps the latest launch Intent available so the
 * Bridge / App plugin can read deep-link data and share extras (SEND).
 */
public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Ensure the launch Intent (VIEW / SEND) is the one the bridge sees.
        Intent intent = getIntent();
        if (intent != null) {
            setIntent(intent);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // singleTask: refresh Intent so subsequent deep links / shares are readable.
        setIntent(intent);
    }
}
