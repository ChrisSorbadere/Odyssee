/* Odyssée — alarme de valise : une par voyage (jour + heure).
   Notification Android (plugin LocalNotifications, APK récent) + e-mail facultatif (Apps Script de Chris).
   Toucher la notification (ou le lien de l'e-mail) ouvre la valise du voyage sur « ce qui manque encore ». */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const A = Od.Alarme = {};
  const CANAL = 'valise';
  const PAGE_LIEN = 'https://chrissorbadere.github.io/Odyssee/docs/ouvrir.html?v=';

  const notifDispo = () => Od.pluginDispo('LocalNotifications');
  const LN = () => Od.plugin('LocalNotifications');
  const trouver = id => ui.voyages().find(v => v.id === id);
  const manquants = v => (v.valise || []).filter(x => !x.ok).map(x => x.t);
  const quand = v => (v.alarmeValise ? new Date(v.alarmeValise) : null);
  const aVenir = v => { const d = quand(v); return !!d && d.getTime() > Date.now(); };
  const deux = n => String(n).padStart(2, '0');
  /** Identifiant numérique stable (31 bits, non nul) dérivé de l'identifiant du voyage */
  const idNotif = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return (Math.abs(h) % 2000000000) + 1; };
  A._idNotif = idNotif;
  const fmt = d => `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${deux(d.getHours())}:${deux(d.getMinutes())}`;
  const pluriel = (n, s, p) => `${n} ${n > 1 ? p : s}`;

  /* ---------- Réglages e-mail (adresse du script + jeton, jamais dans le dépôt) ---------- */
  let mail = { url: '', jeton: '' };
  const pret = Od.lire('rappel-mail', null).then(m => { if (m && typeof m === 'object') mail = { url: m.url || '', jeton: m.jeton || '' }; });
  A.mailConfigure = () => !!(mail.url && mail.jeton);
  A.mail = () => ({ ...mail });
  A.majMail = async m => { mail = { url: (m.url || '').trim(), jeton: (m.jeton || '').trim() }; await Od.ecrire('rappel-mail', mail); };

  async function appelScript(corps) {
    const r = await fetch(mail.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ jeton: mail.jeton, ...corps }) });
    let d = null; try { d = await r.json(); } catch { /* réponse illisible */ }
    if (!d || !d.ok) throw new Error(d && d.erreur === 'jeton' ? 'jeton refusé' : (d && d.erreur) || 'réponse inattendue du script');
    return d;
  }
  A.testerMail = () => appelScript({ action: 'test', lien: PAGE_LIEN + 'test' });

  /* File d'attente : dernier état à envoyer au script, par voyage (rejouée à l'ouverture et au retour du réseau) */
  let file = {};
  const fileLue = Od.lire('rappel-file', {}).then(f => { if (f && typeof f === 'object') file = f; });
  const payloadMail = v => {
    const m = manquants(v);
    if (!v.alarmeValise || !aVenir(v) || !m.length || v.statut !== 'prevu') return { action: 'annuler', id: v.id };
    return { action: 'programmer', id: v.id, titre: v.titre, quand: quand(v).toISOString(), manquants: m, total: v.valise.length, lien: PAGE_LIEN + encodeURIComponent(v.id) };
  };
  let viderEnCours = false;
  async function viderFile() {
    await Promise.all([pret, fileLue]);
    if (viderEnCours || !A.mailConfigure() || !navigator.onLine) return;
    viderEnCours = true;
    try {
      for (const id of Object.keys(file)) {
        try { await appelScript(file[id]); delete file[id]; await Od.ecrire('rappel-file', file); }
        catch (e) { console.warn('Rappel e-mail non envoyé', e); break; }
      }
    } finally { viderEnCours = false; }
  }
  A.viderFile = viderFile;
  async function mettreEnFile(v, action) {
    await Promise.all([pret, fileLue]);
    if (!A.mailConfigure()) return;
    file[v.id] = action === 'annuler' ? { action: 'annuler', id: v.id } : payloadMail(v);
    await Od.ecrire('rappel-file', file);
    viderFile();
  }
  addEventListener('online', viderFile);

  /* ---------- Notification Android ---------- */
  let canalCree = false;
  async function canal() {
    if (canalCree) return;
    try { await LN().createChannel({ id: CANAL, name: 'Alarmes de valise', description: 'Rappel de vérifier la valise avant le départ', importance: 4, visibility: 1, sound: 'valise.wav', vibration: true }); } catch (e) { console.warn(e); }
    canalCree = true;
  }
  async function annulerNotif(v) {
    if (!notifDispo()) return;
    try { await LN().cancel({ notifications: [{ id: idNotif(v.id) }] }); } catch { /* rien à annuler */ }
  }
  async function programmerNotif(v, demander) {
    if (!notifDispo()) return 'indispo';
    await annulerNotif(v);
    const m = manquants(v);
    if (!v.alarmeValise || !aVenir(v) || !m.length || v.statut !== 'prevu') return 'aucune';
    let p = await LN().checkPermissions();
    if (p.display !== 'granted' && demander) p = await LN().requestPermissions();
    if (p.display !== 'granted') return 'refusee';
    await canal();
    const apercu = m.slice(0, 3).join(', ') + (m.length > 3 ? '…' : '');
    await LN().schedule({ notifications: [{
      id: idNotif(v.id), title: `Valise · ${v.titre}`,
      body: `${pluriel(m.length, 'élément pas encore coché', 'éléments pas encore cochés')} : ${apercu}`,
      largeBody: `À vérifier : ${m.join(', ')}`,
      schedule: { at: quand(v), allowWhileIdle: true }, channelId: CANAL, smallIcon: 'ic_stat_odyssee', iconColor: '#f4c46b',
      autoCancel: true, extra: { voyage: v.id }
    }] });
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
      if (v.alarmeValise || file[v.id]) await mettreEnFile(v);
      return etat;
    };
    if (immediat) return faire();
    return new Promise(ok => { minuteurs[v.id] = setTimeout(() => faire().then(ok), 1500); });
  };
  A.annuler = async v => { if (!v) return; clearTimeout(minuteurs[v.id]); await annulerNotif(v); if (v.alarmeValise) await mettreEnFile(v, 'annuler'); };

  /** Au démarrage : reprogramme toutes les alarmes à venir (titre ou liste ont pu changer, restauration…) */
  A.toutPlanifier = async () => {
    const vs = ui.voyages();
    if (notifDispo()) {
      try {
        const p = await LN().checkPermissions();
        if (p.display === 'granted') {
          const { notifications = [] } = await LN().getPending();
          const voulus = new Set(vs.filter(v => v.alarmeValise).map(v => idNotif(v.id)));
          const orphelins = notifications.filter(n => !voulus.has(+n.id));
          if (orphelins.length) await LN().cancel({ notifications: orphelins.map(n => ({ id: +n.id })) });
          for (const v of vs) if (v.alarmeValise) await programmerNotif(v, false);
        }
      } catch (e) { console.warn(e); }
    }
    viderFile();
  };

  /* ---------- Ouverture de la valise sur « ce qui manque » ---------- */
  A.ouvrir = async id => {
    for (let i = 0; i < 50 && !trouver(id); i++) await new Promise(o => setTimeout(o, 100)); // attendre le chargement des voyages
    const v = trouver(id); if (!v) return false;
    if (ui.ongletActif() !== 'voyages') ui.aller('voyages');
    if (Od.Valise) Od.Valise.filtre = id;
    ui.detailVoyage(id);
    setTimeout(() => { const s = $('#f-corps .valise'); if (s) s.previousElementSibling.scrollIntoView({ block: 'start' }); }, 120);
    return true;
  };

  /* ---------- Section dans la fiche du voyage (sous le titre « Valise ») ---------- */
  let edition = null; // id du voyage dont le formulaire est ouvert
  A.fermeture = () => { edition = null; };
  A.section = v => {
    if (v.statut !== 'prevu') return '';
    if (edition === v.id) {
      const d = quand(v) || valeurParDefaut(v);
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
    const d = quand(v), passee = !aVenir(v), canaux = [notifDispo() ? 'notification' : '', A.mailConfigure() ? 'e-mail' : ''].filter(Boolean).join(' + ');
    return `<div class="al-ligne ${passee ? 'passee' : ''}">${ico('reveil')}<span class="al-txt">${passee ? 'Alarme passée' : 'Alarme'} : <b>${esc(fmt(d))}</b>${!passee && canaux ? `<small> · ${canaux}</small>` : ''}${!passee && !manquants(v).length ? '<small> · tout est coché, elle ne sonnera pas</small>' : ''}</span>
      <button class="mini-lien" data-al="editer" data-v="${v.id}">Modifier</button><button class="mini" data-al="suppr" data-v="${v.id}" aria-label="Supprimer l’alarme">${ico('x')}</button></div>
      ${!passee && !notifDispo() && !A.mailConfigure() ? infos() : ''}`;
  };
  function infos() {
    const l = [];
    if (!notifDispo()) l.push(Od.natif() ? 'La notification demande la nouvelle version de l’APK (0.7.0 ou plus). Exporte une sauvegarde avant de l’installer.' : 'Sur la version web, pas de notification : la valise s’ouvrira à la prochaine ouverture de l’appli après l’heure.');
    if (!A.mailConfigure()) l.push('E-mail de rappel : à configurer dans Réglages.');
    return l.length ? `<p class="ligne-info al-info">${l.map(esc).join('<br>')}</p>` : '';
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
    else if (a === 'suppr') { await A.annuler(v); delete v.alarmeValise; delete v.alarmeVue; ui.sauverVoyages(); rafraichir(id); ui.toast('Alarme supprimée'); }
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

  /* ---------- Toucher la notification / lien de l'e-mail ---------- */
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
    App.getLaunchUrl().then(r => { const id = voyageDepuisUrl(r && r.url); if (id) A.ouvrir(id); }).catch(() => {});
  }

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    for (let i = 0; i < 50 && !ui.voyages().length; i++) await new Promise(o => setTimeout(o, 100));
    await A.toutPlanifier();
    // Sans notification (web, ancien APK) : alarme passée depuis moins de 2 jours → on ouvre la valise une fois
    if (notifDispo()) return;
    const now = Date.now();
    const due = ui.voyages().filter(v => v.alarmeValise && v.alarmeVue !== v.alarmeValise && v.statut === 'prevu' && manquants(v).length
      && quand(v).getTime() <= now && now - quand(v).getTime() < 2 * 86400000).sort((a, b) => b.alarmeValise.localeCompare(a.alarmeValise))[0];
    if (!due) return;
    due.alarmeVue = due.alarmeValise; ui.sauverVoyages();
    await A.ouvrir(due.id);
    ui.toast('Alarme de valise : vérifie ce qui manque');
  }
  setTimeout(() => demarrer().catch(e => console.warn(e)), 800);
})();
