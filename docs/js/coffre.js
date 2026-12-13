/* Odyssée — coffre-fort chiffré (passeports, assurances, permis…)
   Chiffrement AES-GCM 256 bits, clé dérivée du mot de passe maître (PBKDF2-SHA-256, 310 000 itérations).
   Rien ne quitte le téléphone ; mot de passe perdu = coffre irrécupérable. */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const C = Od.Coffre = {};

  /* ---------- Outils de chiffrement (réutilisés par la sauvegarde) ---------- */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ITER = 310000;
  const K = Od.crypto = {
    alea: n => crypto.getRandomValues(new Uint8Array(n)),
    async cle(mdp, sel, iter = ITER) {
      const base = await crypto.subtle.importKey('raw', enc.encode(mdp), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    async chiffrer(cle, octets) {
      const iv = K.alea(12);
      return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, octets)) };
    },
    async dechiffrer(cle, b) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv }, cle, b.ct)); },
    texte: o => enc.encode(JSON.stringify(o)),
    objet: u => JSON.parse(dec.decode(u)),
    b64: u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); },
    deB64: s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  };

  /* ---------- État ---------- */
  const TYPES = {
    passeport: 'Passeport', identite: 'Carte d’identité', permis: 'Permis de conduire', ceam: 'Carte européenne d’assurance maladie',
    sante: 'Assurance santé', voyage: 'Assurance voyage', visa: 'Visa', autre: 'Autre document'
  };
  let coffre = null;        // { v, sel, iter, verif, docs, indice } (chiffré)
  let cle = null, docs = []; // ouvert
  let alertes = [];         // [{ type, nom, exp }] en clair, pour les rappels même coffre fermé
  let regl = { verrou: 2, alerte: 6, empreinte: false };
  let minuteur = 0, cache = new Date(0), tentativeEmpreinte = false;
  const urls = new Map();
  const SERVEUR = 'io.github.chrissorbadere.odyssee.coffre';

  const estOuvert = () => !!cle;
  C.estOuvert = estOuvert;
  C.reglages = () => regl;
  C.majReglages = async r => { regl = { ...regl, ...r }; await Od.ecrire('coffre-reglages', regl); calculerAlertes(); ui.nav(); armer(); };

  /* ---------- Échéances ---------- */
  function etat(exp) {
    if (!exp) return null;
    const fin = new Date(Od.finPeriode(exp) + 'T23:59:59'), j = (fin - Date.now()) / 864e5;
    if (j < 0) return { cl: 'ech-perime', txt: 'expiré', j };
    const lim = new Date(); lim.setMonth(lim.getMonth() + (+regl.alerte || 6));
    if (fin <= lim) return { cl: 'ech-bientot', txt: j < 45 ? `expire dans ${Math.ceil(j)} j` : `expire en ${Od.date(exp)}`, j };
    return { cl: 'ech-ok', txt: `valide jusqu’en ${Od.date(exp)}`, j };
  }
  function calculerAlertes() { C.nbAlertes = alertes.filter(a => { const e = etat(a.exp); return e && e.cl !== 'ech-ok'; }).length; }
  Od.badge = id => (id === 'coffre' ? C.nbAlertes || 0 : 0);

  /* ---------- Stockage ---------- */
  async function sauverDocs() {
    coffre.docs = await K.chiffrer(cle, K.texte(docs));
    await Od.ecrire('coffre', coffre);
    alertes = docs.filter(d => d.exp).map(d => ({ type: d.type, nom: libelle(d), exp: d.exp }));
    await Od.ecrire('coffre-alertes', alertes);
    calculerAlertes(); ui.nav();
  }
  const libelle = d => d.nom || TYPES[d.type] || 'Document';

  async function creer(mdp, indice) {
    const sel = K.alea(16), k = await K.cle(mdp, sel);
    coffre = { v: 1, sel, iter: ITER, verif: await K.chiffrer(k, enc.encode('odyssee')), docs: await K.chiffrer(k, K.texte([])), indice: indice || '' };
    await Od.ecrire('coffre', coffre);
    cle = k; docs = [];
    await sauverDocs();
  }
  async function essayer(mdp) {
    const k = await K.cle(mdp, coffre.sel, coffre.iter || ITER);
    try { await K.dechiffrer(k, coffre.verif); } catch { return null; }
    return k;
  }
  async function ouvrirAvec(k) {
    cle = k; docs = K.objet(await K.dechiffrer(k, coffre.docs));
    armer(); C.afficher();
  }
  C.verrouiller = () => {
    cle = null; docs = []; clearTimeout(minuteur);
    urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
    if (ui.ouverte() && $('#feuille').dataset.coffre) ui.fermer();
    C.afficher();
  };
  /** Vérifie le mot de passe sans ouvrir (réglages) */
  C.verifierMdp = async mdp => !!(coffre && await essayer(mdp));
  C.existe = () => !!coffre;
  /** Change le mot de passe : tout est rechiffré */
  C.changerMdp = async (ancien, nouveau) => {
    const k0 = await essayer(ancien); if (!k0) return false;
    const liste = K.objet(await K.dechiffrer(k0, coffre.docs));
    const sel = K.alea(16), k1 = await K.cle(nouveau, sel);
    for (const d of liste) for (const id of d.scans || []) {
      const b = await Od.lire('scan:' + id); if (!b) continue;
      await Od.ecrire('scan:' + id, await K.chiffrer(k1, await K.dechiffrer(k0, b)));
    }
    coffre = { ...coffre, sel, iter: ITER, verif: await K.chiffrer(k1, enc.encode('odyssee')), docs: await K.chiffrer(k1, K.texte(liste)) };
    await Od.ecrire('coffre', coffre);
    if (cle) { cle = k1; docs = liste; }
    if (regl.empreinte) await C.activerEmpreinte(nouveau).catch(() => {});
    return true;
  };

  /* ---------- Empreinte (APK) ---------- */
  const NB = () => Od.plugin('NativeBiometric');
  C.empreintePossible = async () => {
    if (!Od.pluginDispo('NativeBiometric')) return false;
    try { const r = await NB().isAvailable(); return !!r.isAvailable; } catch { return false; }
  };
  C.activerEmpreinte = async mdp => {
    await NB().verifyIdentity({ reason: 'Activer l’empreinte pour le coffre', title: 'Odyssée', subtitle: 'Coffre-fort', negativeButtonText: 'Annuler' });
    await NB().setCredentials({ username: 'odyssee', password: mdp, server: SERVEUR });
    await C.majReglages({ empreinte: true });
  };
  C.desactiverEmpreinte = async () => { try { await NB().deleteCredentials({ server: SERVEUR }); } catch {} await C.majReglages({ empreinte: false }); };
  async function ouvrirParEmpreinte() {
    try {
      await NB().verifyIdentity({ reason: 'Ouvrir le coffre-fort', title: 'Odyssée', subtitle: 'Coffre-fort', negativeButtonText: 'Mot de passe' });
      const c = await NB().getCredentials({ server: SERVEUR });
      const k = await essayer(c.password);
      if (k) return ouvrirAvec(k);
      ui.toast('Empreinte : mot de passe enregistré périmé, tape le mot de passe');
    } catch { /* annulé : on reste sur le mot de passe */ }
  }

  /* ---------- Verrouillage automatique ---------- */
  function armer() {
    clearTimeout(minuteur);
    if (!cle) return;
    const m = +regl.verrou;
    if (m > 0) minuteur = setTimeout(C.verrouiller, m * 60000);
  }
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if (cle) armer(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cache = new Date(); if (cle && +regl.verrou === 0) C.verrouiller(); }
    else if (cle && Date.now() - cache > (+regl.verrou || 0) * 60000) C.verrouiller();
  });

  /* ---------- Écran ---------- */
  const zone = () => $('#e-coffre');
  C.afficher = () => {
    const z = zone(); if (!z) return;
    if (!coffre) {
      z.innerHTML = `<div class="ecran-tete"><h2>Coffre-fort</h2></div><div class="defile"><div class="bientot" style="padding-top:30px">${ico('coffre')}<h3>Tes documents, à l’abri</h3>
        <p>Passeports, cartes d’identité, permis, assurances : numéros, dates et photos, chiffrés sur ton téléphone avec un mot de passe que toi seul connais. Les dates d’expiration te sont rappelées.</p>
        <button class="bouton plein" id="cf-creer">${ico('coffre')}Créer mon coffre</button></div></div>`;
      $('#cf-creer').onclick = feuilleCreation;
      return;
    }
    if (!cle) {
      const n = C.nbAlertes || 0;
      z.innerHTML = `<div class="ecran-tete"><h2>Coffre-fort</h2></div><div class="defile">
        ${n ? `<div class="bandeau alerte">${ico('alerte')}${n} document${n > 1 ? 's' : ''} expiré${n > 1 ? 's' : ''} ou bientôt à renouveler</div>` : ''}
        <div class="verrou">${ico('coffre')}<h3>Coffre verrouillé</h3>
        <form id="cf-form" autocomplete="off"><input type="password" class="saisie" id="cf-mdp" placeholder="Mot de passe" aria-label="Mot de passe du coffre" autocomplete="current-password">
        <button class="bouton plein" type="submit">${ico('ouvert')}Ouvrir</button></form>
        <div class="erreur" id="cf-err" role="alert"></div>
        ${regl.empreinte && Od.natif() ? `<button class="bouton ligne" id="cf-empreinte">${ico('empreinte')}Ouvrir avec l’empreinte</button>` : ''}
        ${coffre.indice ? `<button class="lien-ajout" id="cf-indice">Afficher l’indice</button><div id="cf-indice-txt" class="ligne-info" hidden>Indice : ${esc(coffre.indice)}</div>` : ''}
        </div></div>`;
      $('#cf-form').onsubmit = async e => {
        e.preventDefault();
        const b = e.submitter || $('#cf-form button'); b.disabled = true; b.textContent = 'Ouverture…';
        const k = await essayer($('#cf-mdp').value);
        if (k) return ouvrirAvec(k);
        b.disabled = false; b.innerHTML = ico('ouvert') + 'Ouvrir';
        $('#cf-err').textContent = 'Mot de passe incorrect.'; $('#cf-mdp').select();
      };
      if ($('#cf-empreinte')) $('#cf-empreinte').onclick = ouvrirParEmpreinte;
      if ($('#cf-indice')) $('#cf-indice').onclick = () => { $('#cf-indice-txt').hidden = false; };
      if (regl.empreinte && Od.natif() && !tentativeEmpreinte) { tentativeEmpreinte = true; setTimeout(ouvrirParEmpreinte, 300); }
      return;
    }
    tentativeEmpreinte = false;
    const tri = docs.slice().sort((a, b) => (etat(a.exp)?.j ?? 1e9) - (etat(b.exp)?.j ?? 1e9));
    const n = docs.filter(d => { const e = etat(d.exp); return e && e.cl !== 'ech-ok'; }).length;
    z.innerHTML = `<div class="ecran-tete"><h2>Coffre-fort</h2><button class="bouton ligne" id="cf-fermer">${ico('coffre')}Verrouiller</button></div>
      <div class="defile">
      ${n ? `<div class="bandeau alerte">${ico('alerte')}${n} document${n > 1 ? 's' : ''} à renouveler</div>` : ''}
      ${tri.map(carteDoc).join('') || '<p class="ligne-info" style="margin:20px 0">Aucun document pour l’instant.</p>'}
      <button class="bouton plein" id="cf-ajout" style="width:100%;margin-top:12px">${ico('plus')}Ajouter un document</button>
      <p class="ligne-info" style="margin-top:16px">Verrouillage automatique : ${+regl.verrou ? `après ${regl.verrou} min sans activité` : 'dès que tu quittes l’appli'}. Réglages : onglet Voyages › Réglages et sauvegarde.</p></div>`;
    $('#cf-fermer').onclick = C.verrouiller;
    $('#cf-ajout').onclick = () => editeur(null);
    zone().querySelectorAll('[data-doc]').forEach(b => { b.onclick = () => detail(b.dataset.doc); });
  };
  const masque = n => (!n ? '' : n.length <= 4 ? n : '•••• ' + n.slice(-4));
  function carteDoc(d) {
    const e = etat(d.exp);
    return `<button class="voyage doc" data-doc="${d.id}"><span class="doc-ic">${ico(['ceam', 'sante', 'voyage'].includes(d.type) ? 'document' : 'coffre')}</span>
      <div class="txt"><div class="t">${esc(libelle(d))}</div><div class="p">${esc([d.titulaire, masque(d.numero)].filter(Boolean).join(' · '))}</div>
      ${e ? `<div class="p echeance ${e.cl}">${esc(e.txt)}</div>` : ''}</div>${(d.scans || []).length ? `<div class="modes">${ico('image')}</div>` : ''}</button>`;
  }

  /* ---------- Création ---------- */
  function feuilleCreation() {
    ui.ouvrir({
      titre: 'Créer le coffre',
      corps: `<p class="ligne-info">Choisis un mot de passe solide (8 caractères ou plus). <b>Personne ne peut le récupérer</b> : si tu l’oublies, le contenu du coffre est perdu.</p>
        <label class="champ"><span>Mot de passe</span><input type="password" class="saisie" id="cc-1" autocomplete="new-password"></label>
        <label class="champ"><span>Confirmation</span><input type="password" class="saisie" id="cc-2" autocomplete="new-password"></label>
        <label class="champ"><span>Indice (facultatif, visible sans mot de passe)</span><input type="text" class="saisie" id="cc-i" maxlength="80"></label>
        <div class="erreur" id="cc-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="cc-non">Annuler</button><button class="bouton plein" id="cc-ok">Créer</button>`
    });
    $('#cc-non').onclick = ui.fermer;
    $('#cc-ok').onclick = async () => {
      const a = $('#cc-1').value, b = $('#cc-2').value, err = t => ($('#cc-err').textContent = t);
      if (a.length < 8) return err('Au moins 8 caractères.');
      if (a !== b) return err('Les deux mots de passe sont différents.');
      if ($('#cc-i').value && a.toLowerCase().includes($('#cc-i').value.toLowerCase())) return err('L’indice ne doit pas contenir le mot de passe.');
      $('#cc-ok').disabled = true; $('#cc-ok').textContent = 'Création…';
      await creer(a, $('#cc-i').value.trim());
      ui.fermer(); armer(); C.afficher();
      if (await C.empreintePossible()) proposerEmpreinte(a); else ui.toast('Coffre créé');
    };
  }
  function proposerEmpreinte(mdp) {
    ui.ouvrir({
      titre: 'Ouvrir avec l’empreinte ?',
      corps: '<p class="ligne-info">Le mot de passe est rangé dans la zone sécurisée du téléphone et ne sort qu’après ton empreinte. Tu peux changer d’avis dans les réglages.</p>',
      pied: '<button class="bouton ligne" id="pe-non">Plus tard</button><button class="bouton plein" id="pe-oui">Activer</button>'
    });
    $('#pe-non').onclick = ui.fermer;
    $('#pe-oui').onclick = async () => { try { await C.activerEmpreinte(mdp); ui.fermer(); ui.toast('Empreinte activée'); } catch { ui.toast('Empreinte non activée'); } };
  }

  /* ---------- Photos des documents ---------- */
  async function compresser(fichier) {
    const img = await createImageBitmap(fichier);
    const max = 1800, r = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
    return new Uint8Array(await b.arrayBuffer());
  }
  async function urlScan(id) {
    if (urls.has(id)) return urls.get(id);
    const b = await Od.lire('scan:' + id); if (!b || !cle) return '';
    const u = URL.createObjectURL(new Blob([await K.dechiffrer(cle, b)], { type: 'image/jpeg' }));
    urls.set(id, u); return u;
  }
  async function vignettes(ids, cible, retirer) {
    for (const id of ids) {
      const u = await urlScan(id); if (!u) continue;
      const f = document.createElement('div'); f.className = 'vignette';
      const im = document.createElement('img'); im.src = u; im.alt = 'Photo du document'; im.onclick = () => voir(u);
      f.append(im);
      if (retirer) { const x = document.createElement('button'); x.className = 'mini'; x.innerHTML = ico('x'); x.setAttribute('aria-label', 'Retirer la photo'); x.onclick = () => retirer(id, f); f.append(x); }
      cible.append(f);
    }
  }
  function voir(u) {
    const v = document.createElement('div'); v.className = 'visionneuse';
    const im = document.createElement('img'); im.src = u; im.alt = 'Photo du document';
    v.append(im); v.onclick = () => v.remove(); document.body.append(v);
  }

  /* ---------- Détail ---------- */
  function detail(id) {
    const d = docs.find(x => x.id === id); if (!d) return;
    const e = etat(d.exp);
    const ligne = (k, v, copie) => v ? `<div class="kv"><span>${k}</span><b>${esc(v)}</b>${copie ? `<button class="mini" data-copie="${esc(v)}" aria-label="Copier">${ico('copier')}</button>` : ''}</div>` : '';
    ui.ouvrir({
      titre: libelle(d),
      corps: `${e ? `<div class="statut echeance ${e.cl}"><i></i>${esc(e.txt)}</div>` : ''}
        <div class="kvs">${ligne('Type', TYPES[d.type])}${ligne('Titulaire', d.titulaire)}${ligne('Numéro', d.numero, true)}${ligne('Délivré par', d.pays)}
        ${ligne('Délivré le', Od.date(d.emis))}${ligne('Expire le', Od.date(d.exp))}${ligne('Assistance / contact', d.contact, true)}</div>
        ${d.notes ? `<div class="note-texte">${esc(d.notes)}</div>` : ''}<div class="vignettes" id="cd-vig"></div>`,
      pied: `<button class="bouton ligne" id="cd-modif">${ico('crayon')}Modifier</button><button class="bouton danger" id="cd-suppr" aria-label="Supprimer">${ico('poubelle')}</button>`
    });
    $('#feuille').dataset.coffre = '1';
    vignettes(d.scans || [], $('#cd-vig'));
    $('#f-corps').querySelectorAll('[data-copie]').forEach(b => {
      b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copie); ui.toast('Copié'); } catch { ui.toast('Copie impossible'); } };
    });
    $('#cd-modif').onclick = () => editeur(d);
    $('#cd-suppr').onclick = () => {
      $('#f-pied').innerHTML = '<button class="bouton ligne" id="cd-non">Annuler</button><button class="bouton danger" id="cd-oui">Supprimer ce document</button>';
      $('#cd-non').onclick = () => detail(id);
      $('#cd-oui').onclick = async () => {
        for (const s of d.scans || []) await Od.supprimer('scan:' + s);
        docs = docs.filter(x => x.id !== id); await sauverDocs(); ui.fermer(); C.afficher(); ui.toast('Document supprimé');
      };
    };
  }

  /* ---------- Éditeur ---------- */
  function editeur(d) {
    const ed = d ? JSON.parse(JSON.stringify(d)) : { id: Od.id(), type: 'passeport', nom: '', titulaire: '', numero: '', pays: '', emis: '', exp: '', contact: '', notes: '', scans: [] };
    const nouveaux = [], retires = [];
    const pE = Od.precision(ed.emis) || 'jour', pX = Od.precision(ed.exp) || 'jour';
    ui.ouvrir({
      titre: d ? 'Modifier le document' : 'Nouveau document', pleine: true, corps: `
        <div class="champ"><span>Type</span><div class="chips" id="ce-types">${Object.entries(TYPES).map(([k, t]) => `<button class="chip ${ed.type === k ? 'on' : ''}" data-t="${k}">${t}</button>`).join('')}</div></div>
        <label class="champ"><span>Nom affiché (facultatif)</span><input type="text" class="saisie" id="ce-nom" value="${esc(ed.nom)}" placeholder="Ex. : Passeport français" maxlength="60"></label>
        <label class="champ"><span>Titulaire</span><input type="text" class="saisie" id="ce-tit" value="${esc(ed.titulaire)}" autocomplete="off"></label>
        <label class="champ"><span>Numéro</span><input type="text" class="saisie" id="ce-num" value="${esc(ed.numero)}" autocomplete="off" spellcheck="false"></label>
        <label class="champ"><span>Délivré par (pays, assureur…)</span><input type="text" class="saisie" id="ce-pays" value="${esc(ed.pays)}"></label>
        ${ui.blocDates('doc-emis', pE, [{ id: 'ce-emis', label: 'Délivré le', txt: Od.saisieDepuisIso(ed.emis, pE) }])}
        ${ui.blocDates('doc-exp', pX, [{ id: 'ce-exp', label: 'Expire le', txt: Od.saisieDepuisIso(ed.exp, pX) }])}
        <label class="champ"><span>Assistance / contact (téléphone, n° de contrat…)</span><input type="text" class="saisie" id="ce-contact" value="${esc(ed.contact)}"></label>
        <label class="champ"><span>Notes</span><textarea class="saisie zone" id="ce-notes" rows="3">${esc(ed.notes)}</textarea></label>
        <div class="champ"><span>Photos du document</span><div class="vignettes" id="ce-vig"></div>
          <div class="deux" style="margin-top:8px"><label class="bouton ligne">${ico('image')}Photographier<input type="file" accept="image/*" capture="environment" class="ce-photo" hidden></label>
          <label class="bouton ligne">${ico('document')}Choisir une image<input type="file" accept="image/*" class="ce-photo" hidden></label></div></div>
        <div class="erreur" id="ce-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="ce-annuler">Annuler</button><button class="bouton plein" id="ce-ok">Enregistrer</button>`,
      fermeture: () => { for (const id of nouveaux) Od.supprimer('scan:' + id); }
    });
    $('#feuille').dataset.coffre = '1';
    const retirer = (id, el) => { el.remove(); ed.scans = ed.scans.filter(x => x !== id); if (nouveaux.includes(id)) Od.supprimer('scan:' + id); else retires.push(id); };
    vignettes(ed.scans, $('#ce-vig'), retirer);
    $('#ce-types').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; ed.type = b.dataset.t; $('#ce-types').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); };
    const ajoutPhoto = async e => {
      const f = e.target.files[0]; if (!f || !cle) return;
      ui.toast('Chiffrement de la photo…');
      try {
        const id = Od.id(), o = await compresser(f);
        await Od.ecrire('scan:' + id, await K.chiffrer(cle, o));
        ed.scans.push(id); nouveaux.push(id);
        await vignettes([id], $('#ce-vig'), retirer);
      } catch (x) { ui.toast('Photo illisible'); }
      e.target.value = '';
    };
    document.querySelectorAll('.ce-photo').forEach(i => { i.onchange = ajoutPhoto; });
    $('#ce-annuler').onclick = () => { for (const id of nouveaux) Od.supprimer('scan:' + id); nouveaux.length = 0; d ? detail(d.id) : ui.fermer(); };
    $('#ce-ok').onclick = async () => {
      const lire = (id, p) => Od.lireSaisieDate($('#' + id).value, $('#' + id).dataset.datePrec);
      const emis = lire('ce-emis'), exp = lire('ce-exp');
      if (emis === null || exp === null) return ($('#ce-err').textContent = 'Date incomplète : complète-la ou laisse-la vide.');
      Object.assign(ed, { nom: $('#ce-nom').value.trim(), titulaire: $('#ce-tit').value.trim(), numero: $('#ce-num').value.trim(), pays: $('#ce-pays').value.trim(), contact: $('#ce-contact').value.trim(), notes: $('#ce-notes').value.trim(), emis, exp });
      for (const id of retires) await Od.supprimer('scan:' + id);
      nouveaux.length = 0;
      docs = d ? docs.map(x => (x.id === ed.id ? ed : x)) : [...docs, ed];
      await sauverDocs(); C.afficher(); detail(ed.id); ui.toast(d ? 'Document modifié' : 'Document ajouté');
    };
  }

  /* ---------- Démarrage ---------- */
  Promise.all([Od.lire('coffre', null), Od.lire('coffre-alertes', []), Od.lire('coffre-reglages', null)]).then(([c, a, r]) => {
    coffre = c; alertes = Array.isArray(a) ? a : []; if (r) regl = { ...regl, ...r };
    calculerAlertes(); ui.nav();
    if (document.querySelector('#e-coffre.actif')) C.afficher();
  });
})();
