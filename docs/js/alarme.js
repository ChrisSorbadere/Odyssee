/* Odyssée — alarme de valise : une par voyage (jour + heure).
   Notification Android (plugin LocalNotifications, APK 0.7.0 ou plus), relancée 30 min puis 2 h plus tard
   tant que la valise n'est pas cochée et que la liste n'a pas été ouverte.
   Après l'heure, bandeau sur la carte jusqu'à ce que tout soit coché ou que le départ soit passé.
   Toucher la notification ou le bandeau ouvre la valise sur « ce qui manque encore ». */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const A = Od.Alarme = {};
  const CANAL = 'valise';
  const RELANCES = [0, 30, 120]; // minutes après l'heure de l'alarme

  const notifDispo = () => Od.pluginDispo('LocalNotifications');
  const LN = () => Od.plugin('LocalNotifications');
  const trouver = id => ui.voyages().find(v => v.id === id);
  const manquants = v => (v.valise || []).filter(x => !x.ok).map(x => x.t);
  const quand = v => (v.alarmeValise ? new Date(v.alarmeValise) : null);
  const aVenir = v => { const d = quand(v); return !!d && d.getTime() > Date.now(); };
  const vue = v => !!v.alarmeValise && v.alarmeVue === v.alarmeValise; // liste ouverte après l'alarme : plus de relance
  const deux = n => String(n).padStart(2, '0');
  const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };
  /** Identifiant numérique stable dérivé de l'identifiant du voyage (+0, +1, +2 pour les relances) */
  const idNotif = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return (Math.abs(h) % 2000000000) + 1; };
  const idsNotif = id => RELANCES.map((_, i) => idNotif(id) + i);
  A._idNotif = idNotif;
  const fmt = d => `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${deux(d.getHours())}:${deux(d.getMinutes())}`;
  const pluriel = (n, s, p) => `${n} ${n > 1 ? p : s}`;

  // l'envoi par e-mail a été retiré (v0.7.2) : on efface ses anciens réglages
  Od.supprimer('rappel-mail').catch(() => {}); Od.supprimer('rappel-file').catch(() => {});

  /* ---------- Notification Android ---------- */
  let canalCree = false;
  async function canal() {
    if (canalCree) return;
    try { await LN().createChannel({ id: CANAL, name: 'Alarmes de valise', description: 'Rappel de vérifier la valise avant le départ', importance: 4, visibility: 1, sound: 'valise.wav', vibration: true }); } catch (e) { console.warn(e); }
    canalCree = true;
  }
  async function annulerNotif(v) {
    if (!notifDispo()) return;
    try { await LN().cancel({ notifications: idsNotif(v.id).map(id => ({ id })) }); } catch { /* rien à annuler */ }
  }
  async function programmerNotif(v, demander) {
    if (!notifDispo()) return 'indispo';
    await annulerNotif(v);
    const m = manquants(v), d = quand(v);
    if (!d || !m.length || v.statut !== 'prevu' || vue(v)) return 'aucune';
    const heures = RELANCES.map((min, i) => ({ i, at: new Date(d.getTime() + min * 60000) })).filter(x => x.at.getTime() > Date.now() + 5000);
    if (!heures.length) return 'aucune';
    let p = await LN().checkPermissions();
    if (p.display !== 'granted' && demander) p = await LN().requestPermissions();
    if (p.display !== 'granted') return 'refusee';
    await canal();
    const apercu = m.slice(0, 3).join(', ') + (m.length > 3 ? '…' : '');
    await LN().schedule({ notifications: heures.map(({ i, at }) => ({
      id: idNotif(v.id) + i, title: `${i ? 'Rappel · ' : ''}Valise · ${v.titre}`,
      body: `${pluriel(m.length, 'élément pas encore coché', 'éléments pas encore cochés')} : ${apercu}`,
      largeBody: `À vérifier : ${m.join(', ')}`,
      schedule: { at, allowWhileIdle: true }, channelId: CANAL, smallIcon: 'ic_stat_odyssee', iconColor: '#f4c46b',
      autoCancel: true, extra: { voyage: v.id }
    })) });
    return 'ok';
  }

  /** À appeler après toute modification de la valise ou de l'alarme d'un voyage */
  const minuteurs = {};
  A.planifier = (v, { demander = false, immediat = false } = {}) => {
    if (!v) return Promise.resolve();
    clearTimeout(minuteurs[v.id]);
    const faire = async () => {
      let etat = 'indispo';
      try { etat = await programmerNotif(v, demander); } catch (e) { console.warn('Notification non programmée', e); etat = 'erreur'; }
      A.bandeau();
      return etat;
    };
    if (immediat) return faire();
    return new Promise(ok => { minuteurs[v.id] = setTimeout(() => faire().then(ok), 1500); });
  };
  A.annuler = async v => { if (!v) return; clearTimeout(minuteurs[v.id]); await annulerNotif(v); };

  /** La liste a été vue après l'heure de l'alarme : plus de relance */
  A.marquerVue = v => {
    if (!v || !v.alarmeValise || vue(v) || aVenir(v)) return;
    v.alarmeVue = v.alarmeValise;
    setTimeout(() => { ui.sauverVoyages(); annulerNotif(v); }, 0);
  };

  /** Au démarrage : reprogramme toutes les alarmes (titre ou liste ont pu changer, restauration…) */
  A.toutPlanifier = async () => {
    if (!notifDispo()) return;
    try {
      const p = await LN().checkPermissions();
      if (p.display !== 'granted') return;
      const vs = ui.voyages();
      const { notifications = [] } = await LN().getPending();
      const voulus = new Set(vs.filter(v => v.alarmeValise).flatMap(v => idsNotif(v.id)));
      const orphelins = notifications.filter(n => !voulus.has(+n.id));
      if (orphelins.length) await LN().cancel({ notifications: orphelins.map(n => ({ id: +n.id })) });
      for (const v of vs) if (v.alarmeValise) await programmerNotif(v, false);
    } catch (e) { console.warn(e); }
  };

  /* ---------- Bandeau sur la carte : alarme passée, valise incomplète, départ pas encore passé ---------- */
  const enAttente = () => {
    const auj = aujourdhui(), now = Date.now();
    return ui.voyages().filter(v => v.alarmeValise && v.statut === 'prevu' && manquants(v).length && quand(v).getTime() <= now
      && !(v.debut && v.debut.length === 10 && v.debut < auj)).sort((a, b) => b.alarmeValise.localeCompare(a.alarmeValise));
  };
  A.enAttente = enAttente;
  A.bandeau = () => {
    const ecran = $('#e-carte'); if (!ecran) return;
    let b = $('#alerte-valise');
    const l = enAttente();
    const recadrer = () => { try { if (ui.ongletActif() === 'carte') Od.Carte.taille(); } catch { /* carte pas prête */ } };
    if (!l.length) { if (b) { b.remove(); recadrer(); } return; }
    if (!b) { b = document.createElement('button'); b.id = 'alerte-valise'; b.className = 'alerte-valise'; ecran.querySelector('.entete').after(b); recadrer(); }
    const v = l[0], n = manquants(v).length;
    b.dataset.v = v.id;
    b.innerHTML = `${ico('valise')}<span class="t">Valise <b>${esc(v.titre)}</b> : <span class="num">${n}</span> à vérifier</span>${ico('suivant')}`;
    b.onclick = () => A.ouvrir(v.id);
  };

  /* ---------- Ouverture de la valise sur « ce qui manque » ---------- */
  A.ouvrir = async id => {
    for (let i = 0; i < 50 && !trouver(id); i++) await new Promise(o => setTimeout(o, 100)); // attendre le chargement des voyages
    const v = trouver(id); if (!v) return false;
    if (ui.ongletActif() !== 'voyages') ui.aller('voyages');
    if (Od.Valise) Od.Valise.filtre = id;
    ui.detailVoyage(id);
    setTimeout(() => { const t = $('#f-corps [data-va-titre]'); if (t) t.scrollIntoView({ block: 'start' }); }, 120);
    return true;
  };

  /* ---------- Section dans la fiche du voyage (sous le titre « Valise ») ---------- */
  let edition = null; // id du voyage dont le formulaire est ouvert
  A.fermeture = () => { edition = null; };
  A.section = v => {
    if (v.statut !== 'prevu') return '';
    A.marquerVue(v);
    if (edition === v.id) {
      const d = quand(v) && aVenir(v) ? quand(v) : valeurParDefaut(v);
      return `<form class="al-form" data-al-form="${v.id}">
        <div class="deux"><label class="champ"><span>Jour</span><div class="date-champ">
          <input type="text" inputmode="numeric" autocomplete="off" id="al-date" data-date-prec="jour" placeholder="JJ/MM/AAAA" value="${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}">
          <button type="button" class="mini cal" data-cal="al-date" aria-label="Choisir dans le calendrier">${ico('calendrier')}</button>
          <input type="date" class="date-natif" data-pour="al-date" tabindex="-1" aria-hidden="true"></div></label>
        <label class="champ"><span>Heure</span><input type="text" inputmode="numeric" autocomplete="off" id="al-heure" placeholder="HH:MM" maxlength="5" value="${deux(d.getHours())}:${deux(d.getMinutes())}"></label></div>
        <p class="erreur" id="al-err" role="alert"></p>
        <div class="al-boutons"><button class="bouton plein" type="submit">${ico('reveil')}Enregistrer l’alarme</button><button class="bouton ligne" type="button" data-al="annuler-ed">Annuler</button></div>
        ${infos()}</form>`;
    }
    if (!v.alarmeValise) return `<button class="lien-ajout" data-al="editer" data-v="${v.id}">${ico('reveil')}Programmer une alarme pour vérifier la valise</button>`;
    const d = quand(v), passee = !aVenir(v);
    return `<div class="al-ligne ${passee ? 'passee' : ''}">${ico('reveil')}<span class="al-txt">${passee ? 'Alarme passée' : 'Alarme'} : <b>${esc(fmt(d))}</b>${!passee && !manquants(v).length ? '<small> · tout est coché, elle ne sonnera pas</small>' : !passee && notifDispo() ? '<small> · rappels 30 min et 2 h après si rien n’est vérifié</small>' : ''}</span>
      <button class="mini-lien" data-al="editer" data-v="${v.id}">Modifier</button><button class="mini" data-al="suppr" data-v="${v.id}" aria-label="Supprimer l’alarme">${ico('x')}</button></div>
      ${!passee ? infos() : ''}`;
  };
  function infos() {
    if (notifDispo()) return '';
    const t = Od.natif() ? 'La notification demande la nouvelle version de l’APK (0.7.0 ou plus). Exporte une sauvegarde avant de l’installer. En attendant, un bandeau s’affichera sur la carte après l’heure.'
      : 'Sur la version web, pas de notification : un bandeau s’affichera sur la carte après l’heure.';
    return `<p class="ligne-info al-info">${esc(t)}</p>`;
  }
  function valeurParDefaut(v) {
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(19, 0, 0, 0);
    if (v.debut && v.debut.length === 10) {
      const veille = new Date(v.debut + 'T19:00'); veille.setDate(veille.getDate() - 1);
      if (veille.getTime() > Date.now()) return veille;
    }
    return d;
  }
  A.lireHeure = txt => { const m = String(txt || '').trim().match(/^(\d{1,2})[:h.]?(\d{2})?$/); if (!m) return null; const h = +m[1], mi = +(m[2] || 0); return h < 24 && mi < 60 ? `${deux(h)}:${deux(mi)}` : null; };

  function rafraichir(id) { const y = $('#f-corps').scrollTop; ui.detailVoyage(id); $('#f-corps').scrollTop = y; }
  $('#f-corps').addEventListener('click', async e => {
    const b = e.target.closest('[data-al]'); if (!b) return;
    const id = b.dataset.v || b.closest('[data-al-form]')?.dataset.alForm, v = trouver(id); if (!v) return;
    const a = b.dataset.al;
    if (a === 'editer') { edition = id; rafraichir(id); setTimeout(() => { const f = $('#f-corps .al-form'); f && f.scrollIntoView({ block: 'nearest' }); }, 60); }
    else if (a === 'annuler-ed') { edition = null; rafraichir(id); }
    else if (a === 'suppr') { await A.annuler(v); delete v.alarmeValise; delete v.alarmeVue; ui.sauverVoyages(); rafraichir(id); A.bandeau(); ui.toast('Alarme supprimée'); }
  });
  $('#f-corps').addEventListener('input', e => {
    if (e.target.id !== 'al-heure') return;
    const c = e.target.value.replace(/\D/g, '').slice(0, 4);
    e.target.value = c.length > 2 ? `${c.slice(0, 2)}:${c.slice(2)}` : c;
  });
  $('#f-corps').addEventListener('submit', async e => {
    const f = e.target.closest('[data-al-form]'); if (!f) return;
    e.preventDefault();
    const v = trouver(f.dataset.alForm); if (!v) return;
    const err = t => { $('#al-err').textContent = t; };
    const jour = Od.lireSaisieDate($('#al-date').value, 'jour'), heure = A.lireHeure($('#al-heure').value);
    if (!jour) return err('Jour incomplet ou incorrect (JJ/MM/AAAA).');
    if (!heure) return err('Heure incorrecte (HH:MM).');
    const val = `${jour}T${heure}`;
    if (new Date(val).getTime() <= Date.now()) return err('Cette date est déjà passée.');
    v.alarmeValise = val; delete v.alarmeVue; edition = null;
    ui.sauverVoyages();
    const etat = await A.planifier(v, { demander: true, immediat: true });
    rafraichir(v.id);
    ui.toast(etat === 'refusee' ? 'Alarme enregistrée, mais les notifications sont refusées (réglages Android › Odyssée)'
      : etat === 'erreur' ? 'Alarme enregistrée, mais la notification n’a pas pu être programmée'
      : `Alarme : ${fmt(quand(v))}`);
  });

  /* ---------- Toucher la notification / lien odyssee://valise/<id> ---------- */
  const voyageDepuisUrl = u => { const m = String(u || '').match(/^odyssee:\/\/valise\/([\w-]+)/); return m ? m[1] : null; };
  A._voyageDepuisUrl = voyageDepuisUrl;
  if (notifDispo()) {
    LN().addListener('localNotificationActionPerformed', ev => {
      const id = ev && ev.notification && ev.notification.extra && ev.notification.extra.voyage;
      if (id) A.ouvrir(id);
    });
  }
  if (Od.pluginDispo('App')) {
    const App = Od.plugin('App');
    App.addListener('appUrlOpen', ev => { const id = voyageDepuisUrl(ev && ev.url); if (id) A.ouvrir(id); });
    App.addListener('appStateChange', ev => { if (ev && ev.isActive) A.bandeau(); });
    App.getLaunchUrl().then(r => { const id = voyageDepuisUrl(r && r.url); if (id) A.ouvrir(id); }).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') A.bandeau(); });
  setInterval(() => A.bandeau(), 60000);

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    for (let i = 0; i < 50 && !ui.voyages().length; i++) await new Promise(o => setTimeout(o, 100));
    A.bandeau();
    await A.toutPlanifier();
  }
  setTimeout(() => demarrer().catch(e => console.warn(e)), 800);
})();
