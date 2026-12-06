package stream.soundweave.udi;

import android.content.Intent;
import android.os.BadParcelableException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeChatShare")
public class NativeChatSharePlugin extends Plugin {
    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (!Intent.ACTION_SEND.equals(intent.getAction()) || !"text/plain".equals(intent.getType())) return;

        CharSequence text;
        try {
            text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            intent.removeExtra(Intent.EXTRA_TEXT);
        } catch (BadParcelableException | ClassCastException ignored) {
            return;
        }
        if (text == null || text.length() == 0 || text.length() > 16000) return;

        JSObject payload = new JSObject();
        payload.put("text", text.toString());
        notifyListeners("textShared", payload, true);
    }
}
