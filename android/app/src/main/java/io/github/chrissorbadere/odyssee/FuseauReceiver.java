package io.github.chrissorbadere.odyssee;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.getcapacitor.CapConfig;
import com.getcapacitor.JSObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Le fuseau du téléphone a changé (arrivée dans un autre pays) : l'alarme de valise prévue à 19 h
 * doit sonner à 19 h, heure du nouvel endroit, même si l'appli n'a pas été rouverte.
 * L'heure voulue est dans extra.heureLocale ('AAAA-MM-JJTHH:MM') et extra.plus (minutes de relance), écrits par alarme.js.
 */
public class FuseauReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent i) {
        if (!Intent.ACTION_TIMEZONE_CHANGED.equals(i.getAction())) return;
        String id = i.getStringExtra("time-zone");
        TimeZone fuseau = id != null ? TimeZone.getTimeZone(id) : TimeZone.getDefault();
        SimpleDateFormat locale = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.ROOT);
        locale.setTimeZone(fuseau);
        SimpleDateFormat utc = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);
        utc.setTimeZone(TimeZone.getTimeZone("UTC"));
        NotificationStorage stock = new NotificationStorage(c);
        List<LocalNotification> aRecaler = new ArrayList<>();
        for (String cle : stock.getSavedNotificationIds()) {
            try {
                LocalNotification ancienne = stock.getSavedNotification(cle);
                JSObject o = stock.getSavedNotificationAsJSObject(cle);
                if (ancienne == null || o == null || ancienne.isTriggered() || ancienne.getCancelled()) continue;
                JSObject extra = o.getJSObject("extra"), prog = o.getJSObject("schedule");
                String heure = extra == null ? null : extra.getString("heureLocale");
                if (heure == null || prog == null) continue;
                Date quand = new Date(locale.parse(heure).getTime() + extra.optInt("plus", 0) * 60000L);
                prog.put("at", utc.format(quand));
                o.put("schedule", prog);
                LocalNotification n = LocalNotification.Companion.buildNotificationFromJSObject(o);
                n.setSource(o.toString());
                aRecaler.add(n);
            } catch (Exception e) {
                Log.w("Odyssee", "alarme non recalée " + cle, e);
            }
        }
        if (aRecaler.isEmpty()) return;
        stock.appendNotifications(aRecaler);
        new LocalNotificationManager(stock, null, c, CapConfig.loadDefault(c)).schedule(null, aRecaler);
    }
}
