package com.zibblezabble.puffling.nativebits;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.widget.RemoteViews;

/** The Home Screen widget: the pet, its name, and how it's feeling. Tapping it opens the game. */
public class PetWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, PetWidgetProvider.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    private static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.puffling_widget);
        String name = PetStore.prefs(c).getString("name", "");
        v.setTextViewText(R.id.puffling_widget_name, name.isEmpty() ? "Pufflings" : name);
        v.setTextViewText(R.id.puffling_widget_line, name.isEmpty() ? "Open Pufflings to pick an egg!" : PetStore.line(c));
        Bitmap pet = PetStore.crisp(PetStore.loadImage(c, "pet_idle.png"), 192);
        if (pet != null) v.setImageViewBitmap(R.id.puffling_widget_pet, pet);
        v.setOnClickPendingIntent(R.id.puffling_widget_root, PetStore.openApp(c));
        return v;
    }
}
