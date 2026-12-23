package io.github.chrissorbadere.odyssee;

import static org.junit.Assert.*;

import android.content.Context;
import android.content.Intent;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.BridgeActivity;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Essais sur un vrai Android (émulateur, voir tests/android.sh). Données fictives. Lancés un par un, dans l'ordre. */
@RunWith(AndroidJUnit4.class)
public class OdysseeTest {
    private WebView vue;

    private void ouvrir() throws Exception {
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
        BridgeActivity a = (BridgeActivity) InstrumentationRegistry.getInstrumentation()
            .startActivitySync(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        vue = a.getBridge().getWebView();
        for (int i = 0; i < 60; i++) { if ("true".equals(brut("!!(window.Od&&Od.ui&&Od.nomsPays&&Od.nomsPays.FR)"))) break; Thread.sleep(500); }
        Thread.sleep(3000);
    }
    private String brut(String js) throws Exception {
        final String[] r = new String[1]; CountDownLatch l = new CountDownLatch(1);
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> vue.evaluateJavascript(js, v -> { r[0] = v; l.countDown(); }));
        l.await(20, TimeUnit.SECONDS); return r[0];
    }
    /** Exécute un corps de fonction asynchrone et rend son résultat en texte */
    private String js(String corps) throws Exception {
        brut("window.__t=null;(async()=>{" + corps + "})().then(r=>{window.__t='='+r},e=>{window.__t='ERREUR '+e})");
        for (int i = 0; i < 80; i++) { String v = brut("window.__t"); if (v != null && !"null".equals(v)) return v.substring(1, v.length() - 1); Thread.sleep(250); }
        return "délai dépassé";
    }

    /** Ancienne version : un voyage avec alarme, une note, un billet, un document au coffre */
    @Test public void a_ancienne() throws Exception {
        ouvrir();
        String r = js("const V=(n,cc,lat,lon)=>({n,cc,lat,lon});const K=Od.crypto,sel=K.alea(16),k=await K.cle('ancien-mdp-1',sel);"
            + "await Od.ecrire('voyages',[{id:'v1',titre:'Voyage test',statut:'prevu',debut:'2031-02-10',fin:'2031-02-17',etapes:[V('Saragosse','ES',41.656,-0.877),V('Athènes','GR',37.984,23.728)],trajets:[{mode:'avion',escales:[]}],valise:[{t:'Passeport',ok:false}],alarmeValise:'2031-02-09T19:00',reservations:[{id:'r1',type:'vol',titre:'Vol test',date:'2031-02-10',heure:'08:35',photos:['p1']}]}]);"
            + "await Od.ecrire('notes',[{id:'n1',titre:'Note test',texte:'x',date:'2030-01-01',rattache:null}]);await Od.ecrire('photo:p1',new Uint8Array(5000).fill(7));"
            + "await Od.ecrire('coffre',{v:1,sel,iter:310000,verif:await K.chiffrer(k,new TextEncoder().encode('odyssee')),docs:await K.chiffrer(k,K.texte([{id:'d',type:'passeport',numero:'ZZ99TEST',scans:[]}]))});return Od.VERSION");
        assertEquals("=0.7.2", r);
    }
    /** Nouvelle version installée par-dessus : tout est là */
    @Test public void b_nouvelle() throws Exception {
        ouvrir();
        assertEquals("=0.9.0|Voyage test|Note test|5000|true|false", js("const v=Od.ui.voyages(),n=await Od.lire('notes'),p=await Od.lire('photo:p1');return [Od.VERSION,v[0].titre,n[0].titre,p.length,(await Od.cles()).includes('coffre'),!!document.querySelector('[data-onglet=coffre]')].join('|')"));
        assertEquals("=true", js("await Od.Avant.pret;const v=Od.ui.voyages()[0];const m=Od.Avant.valise(v).manquants;return m.length===2&&m.includes('Passeport')&&v.avantPerso.length===1&&v.retires.length>5"));
        assertEquals("=ZZ99TEST", js("const c=await Od.lire('coffre'),k=await Od.crypto.cle('ancien-mdp-1',c.sel,c.iter);return Od.crypto.objet(await Od.crypto.dechiffrer(k,c.docs))[0].numero"));
        assertEquals("=3", js("await Od.Alarme.toutPlanifier();return (await Od.plugin('LocalNotifications').getPending()).notifications.length"));
        // lecteur PDF dans la vraie WebView
        String pdf = "%PDF-1.4\\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\\ntrailer<</Root 1 0 R>>";
        assertEquals("=application/pdf", js("const f=new File([\"" + pdf + "\"],'b.pdf',{type:'application/pdf'});const x=await Od.Vue.lireFichier(f);await Od.ecrire('photo:p2',x);Od.Vue.ouvrir(['p2']);await new Promise(o=>setTimeout(o,3000));if(!document.querySelector('.vue-page canvas'))throw 'pas de page';Od.Vue.fermer();return (await Od.lire('photo:p2')).type"));
        // sauvegarde complète et relue, zoom, stockage
        assertEquals("=ok", js("const s=await Od.Reglages._tests.fabriquer('azerty1');const c=await Od.Reglages._tests.lire(s,'azerty1');await Od.secours.garder();if(!await Od.secours.date())throw 'secours';return c.entrees.find(e=>e[0]==='photo:p1')[1].length===5000?'ok':'non'"));
        assertEquals("=true", js("return Od.demarre"));
        js("Od.ui.fermer();Od.ui.aller('carte');return 1"); Thread.sleep(1500);
    }
    private long prochaine() throws Exception {
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext(); long m = Long.MAX_VALUE;
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"); f.setTimeZone(TimeZone.getTimeZone("UTC"));
        for (Map.Entry<String, ?> e : c.getSharedPreferences("NOTIFICATION_STORE", 0).getAll().entrySet()) m = Math.min(m, f.parse(new JSONObject((String) e.getValue()).getJSONObject("schedule").getString("at")).getTime());
        return m;
    }
    private void attendu(String utc) throws Exception {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd HH:mm"); f.setTimeZone(TimeZone.getTimeZone("UTC")); assertEquals(utc, f.format(new Date(prochaine())));
    }
    /** Fuseau changé, appli jamais rouverte : 19 h aux Antilles = 23 h UTC (à Madrid : 18 h UTC) */
    @Test public void c_madrid() throws Exception { attendu("2031-02-09 18:00"); }
    @Test public void d_martinique() throws Exception { attendu("2031-02-09 23:00"); }
    /** Alarme dans 5 à 6 minutes, avant un redémarrage */
    @Test public void e_bientot() throws Exception {
        ouvrir();
        assertEquals("=ok", js("const v=Od.ui.voyages()[0],d=new Date(Date.now()+6*60000);v.alarmeValise=Od.isoLocal(d)+'T'+Od.heureLocale(d);await Od.ui.sauverVoyages();return Od.Alarme.planifier(v,{immediat:true})"));
    }
}
