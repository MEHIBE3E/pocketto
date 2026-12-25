package app.pocketto;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

/**
 * Capacitor entry activity. Keeps the latest launch Intent available so the
 * Bridge / App plugin can read deep-link data and share extras (SEND).
 */
public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PockettoNativePlugin.class);
        Intent rewritten = rewriteShareIntent(getIntent());
        if (rewritten != null) {
            setIntent(rewritten);
        }
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        Intent rewritten = rewriteShareIntent(intent);
        super.onNewIntent(rewritten);
        if (rewritten != null) {
            setIntent(rewritten);
        }
    }

    /**
     * ACTION_SEND / ACTION_SEND_MULTIPLE:
     * - files go to the share inbox and pocketto://share
     * - plain text still opens pocketto://chat?text=…
     */
    private Intent rewriteShareIntent(Intent intent) {
        if (intent == null) return null;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            return intent;
        }
        if (ShareInbox.handleSendIntent(this, intent)) {
            Intent view = new Intent(intent);
            view.setAction(Intent.ACTION_VIEW);
            view.setData(Uri.parse("pocketto://share"));
            return view;
        }
        if (!Intent.ACTION_SEND.equals(action)) return intent;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null || text.trim().isEmpty()) {
            CharSequence sequence = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            text = sequence != null ? sequence.toString() : null;
        }
        if (text == null || text.trim().isEmpty()) return intent;
        Intent view = new Intent(intent);
        view.setAction(Intent.ACTION_VIEW);
        view.setData(Uri.parse("pocketto://chat?text=" + Uri.encode(text)));
        return view;
    }
}
