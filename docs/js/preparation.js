/* Odyssée — réservations (billets, hébergements…) et budget de chaque voyage */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const P = Od.Prepa = {};

  const TYPES = { vol: ['Vol', 'avion'], train: ['Train', 'train'], bateau: ['Bateau', 'bateau'], bus: ['Bus', 'bus'], logement: ['Logement', 'lit'], voiture: ['Location de voiture', 'voiture'], activite: ['Activité', 'etoile'], autre: ['Autre', 'document'] };
  const CATS = { transport: 'Transport', logement: 'Logement', repas: 'Repas', activites: 'Activités', achats: 'Achats', autre: 'Autre' };
  const CAT_TYPE = { vol: 'transport', train: 'transport', bateau: 'transport', bus: 'transport', voiture: 'transport', logement: 'logement', activite: 'activites', autre: 'autre' };
  const DEVISES = ['EUR', 'USD', 'GBP', 'CHF', 'MAD', 'JPY', 'CAD', 'AUD', 'NZD', 'XPF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'MXN', 'BRL', 'THB', 'CNY', 'INR', 'ZAR', 'AED', 'TND', 'EGP'];
  const trouver = id => ui.voyages().find(v => v.id === id);
  const sauver = () => ui.sauverVoyages();
  const fmt = (n, dev = 'EUR') => { try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: dev, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n).replace(/\u202f/g, '\u00a0'); } catch { return `${Od.nombre(n)} ${dev}`; } };
  const lireMontant = t => { const x = parseFloat(String(t || '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? Math.round(x * 100) / 100 : null; };

  /* ---------- Taux de change (BCE via Frankfurter, gardés pour le hors ligne ; taux perso sinon) ---------- */
  let taux = { date: '', rates: {} }, perso = {};
  Promise.all([Od.lire('taux', null), Od.lire('taux-perso', {})]).then(([t, p]) => { if (t) taux = t; perso = p || {}; majTaux(); });
  async function majTaux(forcer) {
    if (!navigator.onLine || (!forcer && taux.date === new Date().toISOString().slice(0, 10))) return;
    try {
      const r = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR', { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      taux = { date: new Date().toISOString().slice(0, 10), bce: j.date, rates: j.rates || {} };
      Od.ecrire('taux', taux);
    } catch {}
  }
  /** montant converti en euros, ou null si taux inconnu */
  const enEuros = (m, dev) => (dev === 'EUR' ? m : taux.rates[dev] ? m / taux.rates[dev] : perso[dev] ? m / perso[dev] : null);

  /* ---------- Sections dans le détail du voyage ---------- */
  const heure = r => [r.date ? Od.date(r.date) : '', r.heure].filter(Boolean).join(' · ');
  P.sectionReservations = v => {
    const l = (v.reservations || []).slice().sort((a, b) => `${a.date || '9'}${a.heure || ''}`.localeCompare(`${b.date || '9'}${b.heure || ''}`));
    return `<div class="section-titre">Réservations et billets</div>
      ${l.map(r => `<button class="voyage resa" data-resa="${r.id}" data-v="${v.id}"><span class="doc-ic">${ico(TYPES[r.type][1])}</span><div class="txt">
        <div class="t">${esc(r.titre || TYPES[r.type][0])}</div>
        <div class="p">${esc([heure(r), [r.de, r.a].filter(Boolean).join(' → ')].filter(Boolean).join(' · '))}</div>
        ${r.confirmation ? `<div class="p">Réf. ${esc(r.confirmation)}</div>` : ''}</div>${(r.photos || []).length ? `<div class="modes">${ico('image')}</div>` : ''}</button>`).join('')}
      <button class="lien-ajout" data-resa-nouv="${v.id}">${ico('plus')}Ajouter une réservation ou un billet</button>`;
  };
  P.sectionBudget = v => {
    const d = v.depenses || [], b = v.budget || {};
    let total = 0, inconnu = [];
    const parCat = {};
    for (const x of d) { const e = enEuros(x.montant, x.devise); if (e == null) { inconnu.push(x.devise); continue; } total += e; parCat[x.cat] = (parCat[x.cat] || 0) + e; }
    const pct = b.prevu ? Math.min(100, total / b.prevu * 100) : 0;
    return `<div class="section-titre">Budget</div>
      <div class="budget-tete"><div><b class="num">${fmt(total)}</b><span>dépensé${b.prevu ? ` sur ${fmt(b.prevu)}` : ''}</span></div>
        <button class="mini" data-bud="regler" data-v="${v.id}" aria-label="Budget prévu">${ico('crayon')}</button></div>
      ${b.prevu ? `<div class="jauge ${total > b.prevu ? 'depasse' : ''}"><i style="width:${pct.toFixed(1)}%"></i></div>${total > b.prevu ? `<p class="ligne-info" style="color:var(--c-erreur)">Dépassement de ${fmt(total - b.prevu)}</p>` : `<p class="ligne-info">Reste ${fmt(b.prevu - total)}</p>`}` : ''}
      ${Object.keys(parCat).length ? `<div class="liste-simple">${Object.entries(parCat).sort((a, c) => c[1] - a[1]).map(([c, m]) => `<span class="puce">${CATS[c] || c} · ${fmt(m)}</span>`).join('')}</div>` : ''}
      ${inconnu.length ? `<p class="ligne-info">Sans taux de change (non comptés) : ${[...new Set(inconnu)].join(', ')}. <button class="lien-ajout" data-bud="taux" data-v="${v.id}" data-dev="${inconnu[0]}">Indiquer le taux</button></p>` : ''}
      ${d.slice().reverse().map(x => `<button class="va-ligne dep" data-dep="${x.id}" data-v="${v.id}"><span class="dep-t">${esc(x.libelle || CATS[x.cat])}<small>${esc([CATS[x.cat], x.date ? Od.date(x.date) : ''].filter(Boolean).join(' · '))}</small></span><b class="num">${fmt(x.montant, x.devise)}</b></button>`).join('')}
      <button class="lien-ajout" data-dep-nouv="${v.id}">${ico('plus')}Ajouter une dépense</button>
      ${taux.bce ? `<p class="ligne-info" style="font-size:11px">Taux BCE du ${new Date(taux.bce).toLocaleDateString('fr-FR')} (Frankfurter).</p>` : ''}`;
  };

  function rafraichir(id) { const y = $('#f-corps').scrollTop; ui.detailVoyage(id); $('#f-corps').scrollTop = y; }
  document.addEventListener('click', e => {
    const t = e.target;
    let b;
    if ((b = t.closest('[data-resa]'))) { e.stopPropagation(); return detailResa(b.dataset.v, b.dataset.resa); }
    if ((b = t.closest('[data-resa-nouv]'))) return editeurResa(b.dataset.resaNouv, null);
    if ((b = t.closest('[data-dep]'))) { e.stopPropagation(); return editeurDep(b.dataset.v, b.dataset.dep); }
    if ((b = t.closest('[data-dep-nouv]'))) return editeurDep(b.dataset.depNouv, null);
    if ((b = t.closest('[data-bud="regler"]'))) return reglerBudget(b.dataset.v);
    if ((b = t.closest('[data-bud="taux"]'))) return reglerTaux(b.dataset.v, b.dataset.dev);
  }, true);

  /* ---------- Réservations ---------- */
  async function compresser(f) {
    const img = await createImageBitmap(f), r = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85))).arrayBuffer());
  }
  async function vignettes(ids, cible, retirer) {
    for (const id of ids) {
      const o = await Od.lire('photo:' + id); if (!o) continue;
      const u = URL.createObjectURL(new Blob([o], { type: 'image/jpeg' }));
      const f = document.createElement('div'); f.className = 'vignette';
      const im = document.createElement('img'); im.src = u; im.alt = 'Billet'; im.onclick = () => { const v = document.createElement('div'); v.className = 'visionneuse'; const i2 = document.createElement('img'); i2.src = u; v.append(i2); v.onclick = () => v.remove(); document.body.append(v); };
      f.append(im);
      if (retirer) { const x = document.createElement('button'); x.className = 'mini'; x.innerHTML = ico('x'); x.setAttribute('aria-label', 'Retirer'); x.onclick = () => retirer(id, f); f.append(x); }
      cible.append(f);
    }
  }
  function detailResa(vid, id) {
    const v = trouver(vid), r = v && (v.reservations || []).find(x => x.id === id); if (!r) return;
    const kv = (k, val, copie) => val ? `<div class="kv"><span>${k}</span><b>${esc(val)}</b>${copie ? `<button class="mini" data-copie="${esc(val)}" aria-label="Copier">${ico('copier')}</button>` : ''}</div>` : '';
    ui.ouvrir({
      titre: r.titre || TYPES[r.type][0],
      corps: `<div class="statut">${ico(TYPES[r.type][1])}${TYPES[r.type][0]}</div><div class="kvs">
        ${kv('Date', heure(r))}${kv('De', r.de)}${kv('À', r.a)}${kv('Fin / arrivée', [r.dateFin ? Od.date(r.dateFin) : '', r.heureFin].filter(Boolean).join(' · '))}
        ${kv('Compagnie / n°', r.numero, true)}${kv('Réf. de réservation', r.confirmation, true)}${kv('Adresse', r.adresse, true)}${kv('Contact', r.contact, true)}
        ${r.prix != null ? kv('Prix', fmt(r.prix, r.devise || 'EUR')) : ''}</div>
        ${r.notes ? `<div class="note-texte">${esc(r.notes)}</div>` : ''}<div class="vignettes" id="rd-vig"></div>
        ${r.adresse ? `<a class="bouton ligne" style="width:100%;margin-top:12px" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.adresse)}" data-externe>${ico('carte')}Ouvrir l’adresse dans Maps</a>` : ''}`,
      pied: `<button class="bouton ligne" id="rd-retour">Voyage</button><button class="bouton ligne" id="rd-modif">${ico('crayon')}Modifier</button><button class="bouton danger" id="rd-suppr" aria-label="Supprimer">${ico('poubelle')}</button>`
    });
    vignettes(r.photos || [], $('#rd-vig'));
    $('#f-corps').querySelectorAll('[data-copie]').forEach(b => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copie); ui.toast('Copié'); } catch { ui.toast('Copie impossible'); } }; });
    $('#rd-retour').onclick = () => ui.detailVoyage(vid);
    $('#rd-modif').onclick = () => editeurResa(vid, r);
    $('#rd-suppr').onclick = () => {
      $('#f-pied').innerHTML = '<button class="bouton ligne" id="rd-non">Annuler</button><button class="bouton danger" id="rd-oui">Supprimer</button>';
      $('#rd-non').onclick = () => detailResa(vid, id);
      $('#rd-oui').onclick = async () => {
        for (const p of r.photos || []) await Od.supprimer('photo:' + p);
        v.reservations = v.reservations.filter(x => x.id !== id);
        v.depenses = (v.depenses || []).filter(x => x.resaId !== id);
        sauver(); ui.detailVoyage(vid); ui.toast('Réservation supprimée');
      };
    };
  }
  function editeurResa(vid, r) {
    const v = trouver(vid); if (!v) return;
    const ed = r ? JSON.parse(JSON.stringify(r)) : { id: Od.id(), type: 'vol', titre: '', date: '', heure: '', dateFin: '', heureFin: '', de: '', a: '', numero: '', confirmation: '', adresse: '', contact: '', prix: null, devise: 'EUR', notes: '', photos: [] };
    const nouvelles = [], retirees = [];
    const champ = (id, lab, val, attrs = '') => `<label class="champ"><span>${lab}</span><input type="text" class="saisie" id="${id}" value="${esc(val ?? '')}" ${attrs}></label>`;
    ui.ouvrir({
      titre: r ? 'Modifier la réservation' : 'Nouvelle réservation', pleine: true, corps: `
        <div class="champ"><span>Type</span><div class="chips" id="re-types">${Object.entries(TYPES).map(([k, [t, i]]) => `<button class="chip ${ed.type === k ? 'on' : ''}" data-t="${k}">${ico(i)}${t}</button>`).join('')}</div></div>
        ${champ('re-titre', 'Titre', ed.titre, 'placeholder="Ex. : Vol Saragosse – Athènes, Hôtel Plaka" maxlength="80"')}
        ${ui.blocDates('resa-d', 'jour', [{ id: 're-date', label: 'Date (départ / arrivée à l’hôtel)', txt: Od.saisieDepuisIso(ed.date, 'jour') }])}
        <div class="deux">${champ('re-heure', 'Heure', ed.heure, 'inputmode="numeric" placeholder="HH:MM" maxlength="5"')}${champ('re-heure-fin', 'Heure d’arrivée', ed.heureFin, 'inputmode="numeric" placeholder="HH:MM" maxlength="5"')}</div>
        <div class="deux">${champ('re-de', 'De', ed.de)}${champ('re-a', 'À', ed.a)}</div>
        ${ui.blocDates('resa-f', 'jour', [{ id: 're-date-fin', label: 'Date de fin (retour, départ de l’hôtel)', txt: Od.saisieDepuisIso(ed.dateFin, 'jour') }])}
        ${champ('re-num', 'Compagnie / n° de vol ou de train', ed.numero)}
        ${champ('re-conf', 'Référence de réservation', ed.confirmation, 'autocomplete="off" spellcheck="false"')}
        ${champ('re-adr', 'Adresse', ed.adresse)}
        ${champ('re-contact', 'Contact (téléphone, e-mail)', ed.contact)}
        <div class="deux">${champ('re-prix', 'Prix (facultatif)', ed.prix ?? '', 'inputmode="decimal"')}<label class="champ"><span>Devise</span><select class="saisie" id="re-dev">${DEVISES.map(d => `<option ${d === (ed.devise || 'EUR') ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div>
        <p class="ligne-info" style="margin-top:-8px">Le prix est ajouté automatiquement au budget du voyage.</p>
        <label class="champ"><span>Notes</span><textarea class="saisie zone" id="re-notes" rows="3">${esc(ed.notes)}</textarea></label>
        <div class="champ"><span>Billet, carte d’embarquement, confirmation (photo ou capture)</span><div class="vignettes" id="re-vig"></div>
          <div class="deux" style="margin-top:8px"><label class="bouton ligne">${ico('image')}Photographier<input type="file" accept="image/*" capture="environment" class="re-photo" hidden></label>
          <label class="bouton ligne">${ico('document')}Choisir une image<input type="file" accept="image/*" class="re-photo" hidden></label></div></div>
        <div class="erreur" id="re-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="re-non">Annuler</button><button class="bouton plein" id="re-ok">Enregistrer</button>`,
      fermeture: () => { for (const id of nouvelles) Od.supprimer('photo:' + id); }
    });
    const retirer = (id, el) => { el.remove(); ed.photos = ed.photos.filter(x => x !== id); if (nouvelles.includes(id)) Od.supprimer('photo:' + id); else retirees.push(id); };
    vignettes(ed.photos, $('#re-vig'), retirer);
    $('#re-types').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; ed.type = b.dataset.t; $('#re-types').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); };
    ['re-heure', 're-heure-fin'].forEach(id => { $('#' + id).addEventListener('input', e => { const c = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = c.length > 2 ? c.slice(0, 2) + ':' + c.slice(2) : c; }); });
    document.querySelectorAll('.re-photo').forEach(i => { i.onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const id = Od.id(); await Od.ecrire('photo:' + id, await compresser(f)); ed.photos.push(id); nouvelles.push(id); await vignettes([id], $('#re-vig'), retirer); } catch { ui.toast('Image illisible'); }
      e.target.value = '';
    }; });
    $('#re-non').onclick = () => { for (const id of nouvelles) Od.supprimer('photo:' + id); nouvelles.length = 0; r ? detailResa(vid, r.id) : ui.detailVoyage(vid); };
    $('#re-ok').onclick = async () => {
      const err = t => ($('#re-err').textContent = t);
      const date = Od.lireSaisieDate($('#re-date').value, 'jour'), dateFin = Od.lireSaisieDate($('#re-date-fin').value, 'jour');
      if (date === null || dateFin === null) return err('Date incomplète : JJ/MM/AAAA, ou laisse-la vide.');
      const h = $('#re-heure').value, hf = $('#re-heure-fin').value, hOk = x => !x || /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
      if (!hOk(h) || !hOk(hf)) return err('Heure au format HH:MM (ex. 08:35).');
      const prixTxt = $('#re-prix').value.trim(), prix = prixTxt ? lireMontant(prixTxt) : null;
      if (prixTxt && prix == null) return err('Prix illisible (ex. 129,90).');
      Object.assign(ed, { titre: $('#re-titre').value.trim(), date, dateFin, heure: h, heureFin: hf, de: $('#re-de').value.trim(), a: $('#re-a').value.trim(), numero: $('#re-num').value.trim(), confirmation: $('#re-conf').value.trim(), adresse: $('#re-adr').value.trim(), contact: $('#re-contact').value.trim(), prix, devise: $('#re-dev').value, notes: $('#re-notes').value.trim() });
      for (const id of retirees) await Od.supprimer('photo:' + id);
      nouvelles.length = 0;
      v.reservations = r ? v.reservations.map(x => (x.id === ed.id ? ed : x)) : [...(v.reservations || []), ed];
      // dépense liée au prix
      v.depenses = (v.depenses || []).filter(x => x.resaId !== ed.id);
      if (prix != null) v.depenses.push({ id: Od.id(), resaId: ed.id, libelle: ed.titre || TYPES[ed.type][0], montant: prix, devise: ed.devise, cat: CAT_TYPE[ed.type], date: ed.date });
      sauver(); detailResa(vid, ed.id); ui.toast(r ? 'Réservation modifiée' : 'Réservation ajoutée');
    };
  }

  /* ---------- Dépenses ---------- */
  function editeurDep(vid, id) {
    const v = trouver(vid); if (!v) return;
    const x = id ? (v.depenses || []).find(d => d.id === id) : null;
    const der = (v.depenses || []).slice(-1)[0];
    const ed = x ? { ...x } : { id: Od.id(), libelle: '', montant: null, devise: (der && der.devise) || 'EUR', cat: 'repas', date: new Date().toISOString().slice(0, 10) };
    ui.ouvrir({
      titre: x ? 'Modifier la dépense' : 'Nouvelle dépense', corps: `
        <div class="deux"><label class="champ"><span>Montant</span><input type="text" class="saisie" id="dp-m" inputmode="decimal" value="${esc(ed.montant ?? '')}"></label>
        <label class="champ"><span>Devise</span><select class="saisie" id="dp-dev">${DEVISES.map(d => `<option ${d === ed.devise ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div>
        <label class="champ"><span>Libellé</span><input type="text" class="saisie" id="dp-l" value="${esc(ed.libelle)}" maxlength="60" placeholder="Ex. : dîner, musée, taxi"></label>
        <div class="champ"><span>Catégorie</span><div class="chips" id="dp-cats">${Object.entries(CATS).map(([k, t]) => `<button class="chip ${ed.cat === k ? 'on' : ''}" data-c="${k}">${t}</button>`).join('')}</div></div>
        ${ui.blocDates('dep', 'jour', [{ id: 'dp-date', label: 'Date', txt: Od.saisieDepuisIso(ed.date, 'jour') }])}
        ${x && x.resaId ? '<p class="ligne-info">Liée à une réservation : son prix se modifie depuis la réservation.</p>' : ''}
        <div class="erreur" id="dp-err" role="alert"></div>`,
      pied: `${x ? `<button class="bouton danger" id="dp-suppr" aria-label="Supprimer">${ico('poubelle')}</button>` : ''}<button class="bouton ligne" id="dp-non">Annuler</button><button class="bouton plein" id="dp-ok">Enregistrer</button>`
    });
    if (!x) setTimeout(() => { const m = $('#dp-m'); m && m.focus(); }, 260);
    $('#dp-cats').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; ed.cat = b.dataset.c; $('#dp-cats').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); };
    $('#dp-non').onclick = () => rafraichir(vid);
    if (x) $('#dp-suppr').onclick = () => { v.depenses = v.depenses.filter(d => d.id !== x.id); sauver(); rafraichir(vid); ui.toast('Dépense supprimée'); };
    $('#dp-ok').onclick = async () => {
      const m = lireMontant($('#dp-m').value);
      if (m == null || m <= 0) return ($('#dp-err').textContent = 'Indique un montant (ex. 24,50).');
      const date = Od.lireSaisieDate($('#dp-date').value, 'jour');
      if (date === null) return ($('#dp-err').textContent = 'Date incomplète : JJ/MM/AAAA, ou laisse-la vide.');
      Object.assign(ed, { montant: m, devise: $('#dp-dev').value, libelle: $('#dp-l').value.trim(), date });
      v.depenses = x ? v.depenses.map(d => (d.id === ed.id ? ed : d)) : [...(v.depenses || []), ed];
      if (enEuros(ed.montant, ed.devise) == null) await majTaux(true);
      sauver(); rafraichir(vid); ui.toast(x ? 'Dépense modifiée' : 'Dépense ajoutée');
      if (enEuros(ed.montant, ed.devise) == null) setTimeout(() => reglerTaux(vid, ed.devise), 400);
    };
  }
  function reglerBudget(vid) {
    const v = trouver(vid); if (!v) return;
    ui.ouvrir({
      titre: 'Budget prévu', corps: `<label class="champ"><span>Montant total prévu (en euros)</span><input type="text" class="saisie" id="bp-m" inputmode="decimal" value="${esc((v.budget && v.budget.prevu) ?? '')}"></label>
        <p class="ligne-info">Laisse vide pour suivre les dépenses sans budget.</p><div class="erreur" id="bp-err"></div>`,
      pied: `<button class="bouton ligne" id="bp-non">Annuler</button><button class="bouton plein" id="bp-ok">Enregistrer</button>`
    });
    $('#bp-non').onclick = () => rafraichir(vid);
    $('#bp-ok').onclick = () => {
      const t = $('#bp-m').value.trim(), m = t ? lireMontant(t) : null;
      if (t && m == null) return ($('#bp-err').textContent = 'Montant illisible.');
      v.budget = { prevu: m }; sauver(); rafraichir(vid);
    };
  }
  function reglerTaux(vid, dev) {
    ui.ouvrir({
      titre: `Taux de change ${dev}`, corps: `<p class="ligne-info">Ce taux n’est pas fourni par la Banque centrale européenne${navigator.onLine ? '' : ' (ou tu es hors ligne)'}. Indique combien vaut 1 € en ${dev} ; il servira pour tous tes voyages.</p>
        <label class="champ"><span>1 € = … ${dev}</span><input type="text" class="saisie" id="tx-m" inputmode="decimal" value="${esc(perso[dev] ?? '')}"></label><div class="erreur" id="tx-err"></div>`,
      pied: `<button class="bouton ligne" id="tx-non">Plus tard</button><button class="bouton plein" id="tx-ok">Enregistrer</button>`
    });
    $('#tx-non').onclick = () => rafraichir(vid);
    $('#tx-ok').onclick = async () => {
      const m = lireMontant($('#tx-m').value);
      if (!m || m <= 0) return ($('#tx-err').textContent = 'Taux illisible (ex. 10,85).');
      perso[dev] = m; await Od.ecrire('taux-perso', perso); rafraichir(vid);
    };
  }
  P._tests = { enEuros, fmt };
})();
