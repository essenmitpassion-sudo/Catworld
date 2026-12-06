package stream.soundweave.udi;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "PilotVault")
public final class PilotVaultPlugin extends Plugin {
    private static final String ALIAS = "udi.pilot.session.v1";
    private static final String ENTRY = "sealed";
    private static final int IV_SIZE = 12;
    private static final int MAX_BYTES = 8192;

    private SharedPreferences store() {
        return getContext().getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
    }

    private KeyStore keys() throws Exception {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        return keys;
    }

    @PluginMethod
    public void read(PluginCall call) {
        try {
            JSObject result = new JSObject();
            String saved = store().getString(ENTRY, null);
            SecretKey key = (SecretKey) keys().getKey(ALIAS, null);
            if (saved != null && key != null) {
                byte[] blob = Base64.decode(saved, Base64.NO_WRAP);
                if (blob.length < IV_SIZE + 16 || blob.length > MAX_BYTES + IV_SIZE + 16) {
                    call.reject("Invalid pilot session storage");
                    return;
                }
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Arrays.copyOf(blob, IV_SIZE)));
                result.put("value", new String(cipher.doFinal(blob, IV_SIZE, blob.length - IV_SIZE), StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception ignored) {
            call.reject("Pilot session storage unavailable");
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        String value = call.getString("value");
        byte[] plain = value == null ? new byte[0] : value.getBytes(StandardCharsets.UTF_8);
        if (plain.length == 0 || plain.length > MAX_BYTES) {
            call.reject("Invalid pilot session size");
            return;
        }
        try {
            SecretKey key = (SecretKey) keys().getKey(ALIAS, null);
            if (key == null) {
                KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
                generator.init(new KeyGenParameterSpec.Builder(ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build());
                key = generator.generateKey();
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(plain);
            if (iv.length != IV_SIZE) {
                call.reject("Unexpected pilot session encryption");
                return;
            }
            byte[] blob = ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted).array();
            if (!store().edit().putString(ENTRY, Base64.encodeToString(blob, Base64.NO_WRAP)).commit()) {
                call.reject("Pilot session could not be stored");
                return;
            }
            call.resolve();
        } catch (Exception ignored) {
            call.reject("Pilot session storage unavailable");
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        try {
            keys().deleteEntry(ALIAS);
            store().edit().remove(ENTRY).commit();
            call.resolve();
        } catch (Exception ignored) {
            call.reject("Pilot session could not be cleared");
        }
    }
}
