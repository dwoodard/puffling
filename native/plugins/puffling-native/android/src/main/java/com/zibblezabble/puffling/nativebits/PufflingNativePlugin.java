package com.zibblezabble.puffling.nativebits;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Bridge from the game: share the active pet with the widget, and switch the wandering pet on or off. */
@CapacitorPlugin(name = "PufflingNative")
public class PufflingNativePlugin extends Plugin {

    @PluginMethod
    public void setPet(PluginCall call) {
        PetStore.prefs(getContext()).edit()
            .putString("name", call.getString("name", ""))
            .putString("line", call.getString("line", ""))
            .putLong("hungryAt", call.getDouble("hungryAt", 0.0).longValue())
            .putLong("boredAt", call.getDouble("boredAt", 0.0).longValue())
            .apply();
        PetStore.saveImage(getContext(), "pet_idle.png", call.getString("idle"));
        PetStore.saveImage(getContext(), "pet_walk.png", call.getString("walk"));
        PetWidgetProvider.updateAll(getContext());
        JSObject r = new JSObject(); r.put("widget", true); call.resolve(r);
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("platform", "android");
        r.put("wander", true);
        r.put("overlayAllowed", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void setWander(PluginCall call) {
        PetStore.prefs(getContext()).edit()
            .putBoolean("wander", Boolean.TRUE.equals(call.getBoolean("on", false)))
            .putInt("wanderMinutes", call.getInt("minutes", 60))
            .apply();
        PetStore.scheduleWander(getContext());
        if (Boolean.TRUE.equals(call.getBoolean("now", false))) WanderReceiver.walk(getContext(), null);
        JSObject r = new JSObject(); r.put("ok", true); call.resolve(r);
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }
}
