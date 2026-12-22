/* Odyssée — notes et souvenirs */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const N = Od.Notes = {};
  let notes = [];
  let filtre = { type: '', q: '' };
  let ed = null, edOrig = null;

  const sauver = () => Od.ecrire('notes', notes);
  const auj = () => Od.auj();
  const lienOk = u => /^https?:\/\/\S+$/i.test(u);

  /* ---------- Rattachement ---------- */
  function libelle(r) {
    if (!r || !r.type) return null;
    if (r.type === 'pays') return { ico: 'globe', txt: Od.nomPays(r.cc) };
    if (r.type === 'ville') return { ico: 'autre', txt: `${r.ville.n} · ${Od.nomPays(r.ville.cc)}` };
    if (r.type === 'voyage') { const v = ui.voyages().find(x => x.id === r.voyageId); return { ico: 'voyages', txt: v ? v.titre : 'Voyage supprimé' }; }
    return null;
  }
  function concerne(n, ctx) {
    const r = n.rattache || {};
    if (ctx.type === 'voyage') return r.type === 'voyage' && r.voyageId === ctx.voyageId;
    if (ctx.type === 'ville') return r.type === 'ville' && Od.cleVille(r.ville) === Od.cleVille(ctx.ville);
    if (ctx.type === 'pays') return (r.type === 'pays' && r.cc === ctx.cc) || (r.type === 'ville' && r.ville.cc === ctx.cc);
    return false;
  }
  const trier = l => l.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.modifie || 0) - (a.modifie || 0));

  /* ---------- Carte d'une note ---------- */
  function carte(n) {
    const l = libelle(n.rattache);
    const extrait = (n.texte || '').replace(/\s+/g, ' ').slice(0, 140);
    return `<button class="voyage note" data-note="${n.id}"><div class="txt"><div class="t">${esc(n.titre)}</div>
      ${l ? `<div class="p rat">${ico(l.ico)}${esc(l.txt)}</div>` : ''}
      ${extrait ? `<div class="p ext">${esc(extrait)}</div>` : ''}
      <div class="p">${esc(Od.date(n.date))}</div></div>
      ${n.lien ? `<div class="modes" title="Album photos">${ico('image')}</div>` : ''}</button>`;
  }

  /* ---------- Section dans les fiches ---------- */
  N.section = ctx => {
    const l = trier(notes.filter(n => concerne(n, ctx)));
    return `<div class="section-titre">Notes</div>${l.map(carte).join('')}
      <button class="lien-ajout" data-note-nouvelle='${esc(JSON.stringify(ctx))}'>${ico('plus')}Ajouter une note</button>`;
  };

  /* ---------- Liste ---------- */
  N.liste = () => {
    const z = $('#liste-notes');
    const q = Od.norm(filtre.q);
    const l = trier(notes.filter(n => (!filtre.type || (n.rattache && n.rattache.type) === filtre.type || (filtre.type === 'aucun' && !(n.rattache && n.rattache.type)))
      && (!q || Od.norm(`${n.titre} ${n.texte} ${(libelle(n.rattache) || {}).txt || ''}`).includes(q))));
    const chip = (v, t) => `<button class="chip ${filtre.type === v ? 'on' : ''}" data-nf="${v}">${t}</button>`;
    const tete = `<div class="recherche"><input type="search" id="n-q" class="saisie" placeholder="Rechercher dans les notes" value="${esc(filtre.q)}" aria-label="Rechercher"></div>
      <div class="chips" style="margin:12px 0 4px">${chip('', 'Toutes')}${chip('pays', 'Pays')}${chip('ville', 'Villes')}${chip('voyage', 'Voyages')}${chip('aucun', 'Libres')}</div>`;
    let corps;
    if (!notes.length) corps = `<div class="bientot" style="padding-top:40px">${ico('notes')}<h3>Aucune note</h3><p>Écris tes souvenirs, adresses et impressions. Rattache-les à un pays, une ville ou un voyage, et ajoute le lien de ton album Google Photos.</p><button class="bouton plein" data-note-nouvelle="{}">${ico('plus')}Écrire une note</button></div>`;
    else if (!l.length) corps = '<p class="ligne-info" style="margin-top:20px">Aucune note ne correspond.</p>';
    else corps = `<div style="margin-top:12px">${l.map(carte).join('')}</div>`;
    const focus = document.activeElement && document.activeElement.id === 'n-q';
    z.innerHTML = (notes.length ? tete : '') + corps;
    if (focus) { const i = $('#n-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  };
  $('#liste-notes').addEventListener('input', e => { if (e.target.id === 'n-q') { filtre.q = e.target.value; N.liste(); } });
  $('#liste-notes').addEventListener('click', e => { const b = e.target.closest('[data-nf]'); if (b) { filtre.type = b.dataset.nf; N.liste(); } });
  $('#b-note').innerHTML = ico('plus') + 'Nouvelle';
  $('#b-note').onclick = () => editeur(null, {});

  /* ---------- Détail ---------- */
  function detail(id) {
    const n = notes.find(x => x.id === id); if (!n) return;
    const l = libelle(n.rattache);
    ui.ouvrir({
      titre: n.titre,
      corps: `<div class="ligne-info">${esc(Od.date(n.date))}</div>
        ${l ? `<button class="puce rat-lien" data-rat="1">${ico(l.ico)}${esc(l.txt)}</button>` : ''}
        ${n.texte ? `<div class="note-texte">${esc(n.texte)}</div>` : ''}
        ${n.lien ? `<a class="bouton ligne album" href="${esc(n.lien)}" data-externe>${ico('image')}Ouvrir l'album photos</a>` : ''}`,
      pied: `<button class="bouton ligne" id="n-modif">${ico('crayon')}Modifier</button><button class="bouton danger" id="n-suppr" aria-label="Supprimer">${ico('poubelle')}</button>`
    });
    const r = n.rattache || {};
    const rb = document.querySelector('[data-rat]');
    if (rb) rb.onclick = () => {
      if (r.type === 'voyage') ui.detailVoyage(r.voyageId);
      else if (r.type === 'pays') ui.fichePays(r.cc);
      else if (r.type === 'ville') ui.ficheVille(r.ville);
    };
    $('#n-modif').onclick = () => editeur(n);
    $('#n-suppr').onclick = () => {
      $('#f-pied').innerHTML = `<button class="bouton ligne" id="n-non">Annuler</button><button class="bouton danger" id="n-oui">Supprimer cette note</button>`;
      $('#n-non').onclick = () => detail(id);
      $('#n-oui').onclick = () => { const avant = notes; notes = notes.filter(x => x.id !== id); sauver(); ui.fermer(); N.liste(); ui.annulable('Note supprimée', () => { notes = avant; sauver(); N.liste(); }); };
    };
  }

  /* ---------- Éditeur ---------- */
  function editeur(n, ctx = {}) {
    edOrig = n;
    ed = n ? JSON.parse(JSON.stringify(n)) : { titre: '', date: auj(), texte: '', lien: '', rattache: ctx && ctx.type ? ctx : { type: '' } };
    if (!ed.rattache) ed.rattache = { type: '' };
    const p = Od.precision(ed.date) || 'jour';
    ed.dates = { prec: p, d: Od.saisieDepuisIso(ed.date, p) };
    ui.ouvrir({ titre: n ? 'Modifier la note' : 'Nouvelle note', corps: '', pleine: true, garde: true, retour: n ? () => detail(n.id) : null, pied: `<button class="bouton ligne" id="ne-annuler">Annuler</button><button class="bouton plein" id="ne-ok">Enregistrer</button>` , fermeture: () => { ed = null; } });
    rendre();
    $('#ne-annuler').onclick = () => { const o = edOrig; ed = null; o ? detail(o.id) : ui.fermer(); };
    $('#ne-ok').onclick = enregistrer;
    if (!n) setTimeout(() => { const t = $('#ne-titre'); t && t.focus(); }, 260);
  }
  function rendre() {
    const r = ed.rattache;
    const seg = (v, t) => `<button data-ne="rat" data-v="${v}" class="${(r.type || '') === v ? 'on' : ''}">${t}</button>`;
    let choix = '';
    if (r.type === 'pays') choix = `<div class="ville-champ ${r.cc ? 'ok' : ''}" id="ne-pays"><input type="text" autocomplete="off" placeholder="Pays" value="${esc(r.cc ? Od.nomPays(r.cc) : r.texte || '')}" aria-label="Pays"><span class="pays"></span></div>`;
    else if (r.type === 'ville') choix = ui.champVille('nv', r.ville && r.ville.lat != null ? r.ville : { texte: r.texte || '' }, 'Ville');
    else if (r.type === 'voyage') {
      const vs = ui.voyages().slice().sort((a, b) => b.debut.localeCompare(a.debut));
      choix = vs.length ? `<select class="saisie" id="ne-voyage" aria-label="Voyage"><option value="">Choisir un voyage…</option>${vs.map(v => `<option value="${v.id}" ${r.voyageId === v.id ? 'selected' : ''}>${esc(v.titre)} · ${esc(Od.annee(v))}</option>`).join('')}</select>`
        : '<p class="ligne-info">Aucun voyage enregistré pour l’instant.</p>';
    }
    $('#f-corps').innerHTML = `
      <label class="champ"><span>Titre</span><input type="text" id="ne-titre" value="${esc(ed.titre)}" maxlength="100" placeholder="Ex. : le petit restaurant du port"></label>
      ${ui.blocDates('note', ed.dates.prec, [{ id: 'ne-date', label: 'Date', txt: ed.dates.d }])}
      <div class="champ"><span>Liée à</span><div class="segment">${seg('', 'Rien')}${seg('pays', 'Pays')}${seg('ville', 'Ville')}${seg('voyage', 'Voyage')}</div>${choix ? `<div style="margin-top:10px">${choix}</div>` : ''}</div>
      <label class="champ"><span>Texte</span><textarea id="ne-texte" class="saisie zone" rows="7" placeholder="Souvenirs, adresses, conseils…">${esc(ed.texte)}</textarea></label>
      <label class="champ"><span>Album Google Photos (facultatif)</span><input type="text" inputmode="url" id="ne-lien" value="${esc(ed.lien)}" placeholder="https://photos.app.goo.gl/…" autocomplete="off" spellcheck="false"></label>
      <div class="erreur" id="ne-erreur" role="alert"></div>`;
  }
  const corps = $('#f-corps');
  corps.addEventListener('input', e => {
    if (!ed) return;
    const t = e.target, er = $('#ne-erreur'); if (er) er.textContent = '';
    if (t.id === 'ne-titre') ed.titre = t.value;
    else if (t.id === 'ne-date') { ed.dates.d = t.value; ed.dates.prec = t.dataset.datePrec; }
    else if (t.id === 'ne-texte') ed.texte = t.value;
    else if (t.id === 'ne-lien') ed.lien = t.value.trim();
    else if (t.closest('#ne-pays')) { ed.rattache = { type: 'pays', texte: t.value }; t.parentNode.classList.remove('ok'); suggererPays(t.value); }
    else if (t.closest('[data-chemin="nv"]')) {
      const ch = t.closest('.ville-champ');
      ed.rattache = { type: 'ville', texte: t.value }; ch.classList.remove('ok'); ch.querySelector('.pays').textContent = '';
      clearTimeout(corps._t); corps._t = setTimeout(() => ui.suggerer(ch, t.value, v => { ed.rattache = { type: 'ville', ville: v }; }), 120);
    }
  });
  corps.addEventListener('change', e => { if (ed && e.target.id === 'ne-voyage') ed.rattache = { type: 'voyage', voyageId: e.target.value }; });
  corps.addEventListener('click', e => {
    const b = e.target.closest('[data-ne]'); if (!b || !ed) return;
    if (b.dataset.ne === 'rat') { ed.rattache = { type: b.dataset.v }; rendre(); }
  });
  function suggererPays(q) {
    ui.fermerSuggestions();
    const s = Od.norm(q); if (s.length < 2) return;
    const res = Object.entries(Od.nomsPays).filter(([, n]) => Od.norm(n).startsWith(s) || Od.norm(n).includes(' ' + s)).slice(0, 6);
    const ch = $('#ne-pays'); if (!ch) return;
    const box = document.createElement('div'); box.className = 'suggestions';
    if (!res.length) box.innerHTML = '<div class="aucune">Aucun pays trouvé.</div>';
    res.forEach(([cc, n]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n;
      b.addEventListener('pointerdown', ev => ev.preventDefault());
      b.addEventListener('click', () => { ed.rattache = { type: 'pays', cc }; ch.querySelector('input').value = n; ch.classList.add('ok'); ui.fermerSuggestions(); });
      box.append(b);
    });
    ch.append(box);
  }
  async function enregistrer() {
    const err = m => { $('#ne-erreur').textContent = m; $('#ne-erreur').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    const r = ed.rattache;
    if (!ed.titre.trim() && !ed.texte.trim()) return err('Écris au moins un titre ou un texte.');
    if (r.type === 'pays' && !r.cc) return err('Choisis le pays dans la liste proposée.');
    if (r.type === 'ville' && !(r.ville && r.ville.lat != null)) return err('Choisis la ville dans la liste proposée.');
    if (r.type === 'voyage' && !r.voyageId) return err('Choisis le voyage.');
    const date = Od.lireSaisieDate(ed.dates.d, ed.dates.prec);
    if (date === null) return err('Date incomplète ou impossible.');
    if (ed.lien && !lienOk(ed.lien)) return err('Le lien de l’album doit commencer par https://');
    const net = r.type === 'pays' ? { type: 'pays', cc: r.cc } : r.type === 'ville' ? { type: 'ville', ville: { n: r.ville.n, cc: r.ville.cc, lat: r.ville.lat, lon: r.ville.lon } } : r.type === 'voyage' ? { type: 'voyage', voyageId: r.voyageId } : null;
    const titre = ed.titre.trim() || ed.texte.trim().split('\n')[0].slice(0, 60);
    const n = { id: edOrig ? edOrig.id : Od.id(), titre, date: date || auj(), texte: ed.texte.trim(), lien: ed.lien, rattache: net, modifie: Date.now() };
    const avant = notes;
    notes = edOrig ? notes.map(x => (x.id === n.id ? n : x)) : [...notes, n];
    if (!await sauver()) { notes = avant; Od.nonEcrits.delete('notes'); $('#non-enregistre').hidden = true; return err('Pas enregistré : la mémoire du téléphone est peut-être pleine. Libère de la place, puis réessaie.'); }
    ed = null;
    N.liste(); detail(n.id);
    ui.toast(edOrig ? 'Note modifiée' : 'Note enregistrée');
  }

  /* ---------- Clics venant des fiches et de la liste ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-note]');
    if (a) { e.stopPropagation(); return detail(a.dataset.note); }
    const nv = e.target.closest('[data-note-nouvelle]');
    if (nv) { let ctx = {}; try { ctx = JSON.parse(nv.dataset.noteNouvelle); } catch {} editeur(null, ctx); }
  }, true);

  N.enEdition = () => !!ed;
  N.annuler = () => { const o = edOrig; ed = null; if (o) detail(o.id); else ui.fermer(); };
  N.toutes = () => notes;

  Od.lire('notes', []).then(l => { notes = Array.isArray(l) ? l : []; if (document.querySelector('#e-notes.actif')) N.liste(); });
})();
