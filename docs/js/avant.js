/* Odyssée — Préparatifs : une seule liste par échéance, « à faire » et « valise » (type: 'valise').
   Base commune (clé preparatifs-base) + ajouts du voyage (v.avantPerso) ; coches v.avant[id].
   Rien ne se perd : un élément retiré d'un voyage reste dans v.retires (« Retirés », à remettre).
   v.remplaces : éléments de base remplacés par une version propre au voyage. */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const A = Od.Avant = {};
  const L = {
    sherpa: 'https://apply.joinsherpa.com/travel-restrictions', pasteur: 'https://www.pasteur.fr/fr/sante/vaccinations-internationales-et-conseils-aux-voyageurs',
    ariane: 'https://pastel.diplomatie.gouv.fr/fildariane/', airalo: 'https://www.airalo.com', xe: 'https://www.xe.com/fr/currencyconverter/',
    meteo: 'https://fr.weatherspark.com', prises: 'https://www.worldstandards.eu/electricity/plug-voltage-by-country/'
  };
  // j = jours avant le départ ; si = condition ; act = action interne ; lien = site
  const MODELE = [
    { id: 'a1', j: 60, t: 'Passeport ou carte d’identité valables jusqu’au retour (hors UE, souvent 6 mois de plus)' },
    { id: 'a2', j: 60, t: 'Visa ou autorisation d’entrée (ESTA, eVisa…)', si: 'horsUE', lien: 'sherpa' },
    { id: 'a3', j: 60, t: 'Vaccins et traitements conseillés : certains se font plusieurs semaines avant', si: 'horsUE', lien: 'pasteur' },
    { id: 'a4', j: 60, t: 'Lire les conseils aux voyageurs du pays (sécurité, lois, coutumes, santé)', act: 'pays' },
    { id: 'b1', j: 30, t: 'Assurance voyage et assistance rapatriement' },
    { id: 'b2', j: 30, t: 'Carte européenne d’assurance maladie valable', si: 'UE' },
    { id: 'b3', j: 30, t: 'Prévenir la banque, vérifier les plafonds de la carte' },
    { id: 'b4', j: 30, t: 'Permis de conduire international (si location de voiture)', si: 'horsUE' },
    { id: 'b5', j: 30, t: 'Réserver les transports et logements restants', act: 'resa' },
    { id: 'c1', j: 7, t: 'S’inscrire sur Fil d’Ariane (alertes du ministère)', lien: 'ariane' },
    { id: 'c2', j: 7, t: 'Internet sur place : forfait ou eSIM', si: 'horsUE', lien: 'airalo' },
    { id: 'c3', j: 7, t: 'Télécharger les cartes hors ligne (Google Maps) et la langue dans Google Traduction' },
    { id: 'c4', j: 7, t: 'Ordonnances, médicaments habituels, trousse à pharmacie' },
    { id: 'c5', j: 7, t: 'Prévoir des espèces en monnaie locale', si: 'horsEuro', lien: 'xe' },
    { id: 'c6', j: 7, t: 'Météo et climat sur place', lien: 'meteo' },
    { id: 'd1', j: 1, t: 'Enregistrement en ligne et cartes d’embarquement', si: 'avion' },
    { id: 'd2', j: 1, t: 'Horaires et trajet jusqu’à l’aéroport ou la gare', act: 'resa' },
    { id: 'd3', j: 1, t: 'Boucler la valise', act: 'valise' },
    { id: 'd4', j: 1, t: 'Téléphone et batterie chargés, adaptateur de prise', lien: 'prises' },
    { id: 'd5', j: 1, t: 'Maison : plantes, courrier, appareils éteints, clés' }
  ];
  const VALISE = [
    'Passeport ou carte d’identité', 'Billets et réservations', 'Carte bancaire et un peu d’espèces', 'Attestation d’assurance voyage',
    'Carte européenne d’assurance maladie', 'Permis de conduire', 'Téléphone et chargeur', 'Adaptateur de prise', 'Batterie externe',
    'Médicaments habituels', 'Trousse de toilette', 'Lunettes de soleil', 'Vêtements selon la météo', 'Écouteurs'
  ];
  const GROUPES = [[60, 'Deux mois avant'], [30, 'Un mois avant'], [7, 'Une semaine avant'], [1, 'La veille'], [0, 'Le matin du départ']];
  const CONDITIONS = [['', 'Tous les voyages'], ['horsUE', 'Hors UE'], ['UE', 'Dans l’UE'], ['horsEuro', 'Hors zone euro'], ['avion', 'En avion']];
  A.conditions = CONDITIONS; A.groupes = GROUPES;
  const nomGroupe = j => (GROUPES.find(g => g[0] === +j) || [, ''])[1];
  const meme = (a, b) => Od.norm(a) === Od.norm(b);
  const estValise = x => x.type === 'valise';

  /* ---------- Liste de base ---------- */
  // démarche et objet à emporter restent deux lignes, avec des textes qui ne se confondent plus
  const TEXTES = {
    a1: 'Vérifier que le passeport ou la carte d’identité reste valable jusqu’au retour (hors UE, souvent 6 mois de plus)',
    b1: 'Souscrire l’assurance voyage et l’assistance rapatriement',
    b2: 'Demander ou renouveler la carte européenne d’assurance maladie',
    b4: 'Demander le permis de conduire international (si location de voiture)'
  };
  /** Réunit les deux anciennes listes (préparatifs, valise). Un texte modifié par l'utilisateur n'est jamais touché. */
  function fusion(avant, valise) {
    const intact = x => { const m = MODELE.find(y => y.id === x.id); return !!m && m.t === x.t; };
    const a = t => valise.some(x => meme(x, t));
    const medic = avant.some(x => x.id === 'c4' && intact(x)) && a('Médicaments habituels');
    const charge = ['Téléphone et chargeur', 'Adaptateur de prise', 'Batterie externe'].every(a);
    const l = avant.filter(x => !(intact(x) && (x.id === 'd3' || (x.id === 'd4' && charge)))).map(x => {
      if (!intact(x)) return { ...x };
      if (x.id === 'c4' && medic) return { ...x, type: 'valise' };
      return TEXTES[x.id] ? { ...x, t: TEXTES[x.id] } : { ...x };
    });
    const pris = new Set(l.map(x => x.id)), textes = new Set();
    for (const t of valise) {
      if (textes.has(Od.norm(t)) || (medic && meme(t, 'Médicaments habituels'))) continue;
      textes.add(Od.norm(t));
      const racine = 'v-' + Od.norm(t).replace(/[^a-z0-9]+/g, '-'); let id = racine;
      for (let n = 2; pris.has(id); n++) id = `${racine}-${n}`;
      pris.add(id);
      l.push({ id, j: 1, t, type: 'valise', ...(meme(t, 'Adaptateur de prise') ? { lien: 'prises' } : {}) });
    }
    return l;
  }
  let modele = []; // rempli par A.pret
  A.modele = () => modele.map(x => ({ ...x }));
  A.defaut = () => fusion(MODELE, VALISE);
  /** Enregistre la liste de base. Un élément retiré mais déjà coché dans un voyage y reste (ajout propre au voyage). */
  A.majModele = async l => {
    const nv = l.filter(x => x && x.t), ids = new Set(nv.map(x => x.id)), partis = modele.filter(x => !ids.has(x.id));
    let touche = false;
    for (const v of ui.voyages()) for (const x of partis) {
      if (!fait(v, x.id) || cache(v, x.id)) continue;
      const id = 'p' + Od.id();
      v.avantPerso = [...(v.avantPerso || []), { ...x, id, perso: true }]; suivre(v, x.id, id); touche = true;
    }
    modele = nv;
    const ok = await Od.ecrire('preparatifs-base', modele);
    if (touche) ui.sauverVoyages(); else if (Od.Alarme) Od.Alarme.bandeau();
    if (Od.Alarme) ui.voyages().filter(v => v.alarmeValise).forEach(v => Od.Alarme.planifier(v));
    return ok;
  };

  /* ---------- État d'un voyage ---------- */
  const trouver = id => ui.voyages().find(v => v.id === id);
  const fait = (v, id) => !!(v.avant && v.avant[id]);
  const retire = (v, id) => (v.retires || []).includes(id);
  const cache = (v, id) => retire(v, id) || (v.remplaces || []).includes(id);
  /** la coche passe d'un identifiant à un autre */
  const suivre = (v, de, vers) => { if (fait(v, de)) { v.avant = { ...v.avant, [vers]: true }; delete v.avant[de]; } };
  const sauver = v => { const p = ui.sauverVoyages(); if (Od.Alarme && v.alarmeValise) Od.Alarme.planifier(v); return p; };

  /** Ancienne valise du voyage (v.valise) → liste commune. v.valise est gardée telle quelle, par sécurité. */
  function migrer(v) {
    if (v.prep) return false;
    v.prep = 1; v.avant = { ...(v.avant || {}) };
    const l = Array.isArray(v.valise) ? v.valise.filter(x => x && x.t) : [];
    const vus = new Map(); // id → coché
    const base = t => modele.find(m => estValise(m) && meme(m.t, t)) || (meme(t, 'Médicaments habituels') ? modele.find(m => m.id === 'c4' && estValise(m)) : null);
    l.forEach((x, i) => {
      const m = base(x.t), deja = [...(v.avantPerso || [])].find(p => estValise(p) && meme(p.t, x.t));
      let id = m ? m.id : deja ? deja.id : null;
      if (!id) { id = 'pv' + i; v.avantPerso = [...(v.avantPerso || []), { id, j: 1, t: x.t, type: 'valise', perso: true }]; }
      const ok = m && m.id === 'c4' ? !!x.ok && !!v.avant.c4 : !!x.ok; // deux coches réunies : cochée seulement si les deux l'étaient
      vus.set(id, vus.has(id) ? vus.get(id) && ok : ok);
    });
    for (const [id, ok] of vus) { if (ok) v.avant[id] = true; else delete v.avant[id]; }
    if (l.length) { // absents de la valise de ce voyage (retirés, volontairement ou non) : à retrouver dans « Retirés »
      const r = modele.filter(m => estValise(m) && m.id !== 'c4' && !vus.has(m.id)).map(m => m.id);
      if (r.length) v.retires = [...new Set([...(v.retires || []), ...r])];
    } else if (v.avant.d4 && !modele.some(m => m.id === 'd4')) for (const t of ['Téléphone et chargeur', 'Adaptateur de prise', 'Batterie externe']) { const m = base(t); if (m) v.avant[m.id] = true; }
    return true;
  }
  /** Prêt quand la liste de base est lue et que les anciens voyages sont convertis */
  A.pret = (async () => {
    await Promise.resolve();
    let l = await Od.lire('preparatifs-base', null);
    if (!Array.isArray(l)) {
      const [a, va] = await Promise.all([Od.lire('avant-modele', null), Od.lire('valise-modele', null)]);
      l = fusion(Array.isArray(a) ? a.filter(x => x && x.t) : MODELE, Array.isArray(va) && va.length ? va.filter(Boolean) : VALISE);
      if (!Od.panne) await Od.ecrire('preparatifs-base', l);
    }
    modele = l;
    await Od.demarre;
    const n = ui.voyages().filter(migrer).length;
    if (n && !Od.panne) await ui.sauverVoyages(); else ui.majInfo();
    if (Od.Alarme) Od.Alarme.bandeau();
  })();

  /** Feuille de saisie d'un élément : quoi, type, quand. retour(objet | null pour retirer) */
  A.editer = ({ titre, x, cond = true, garder = null, supprimer, retour, annuler }) => {
    const e = { j: 1, si: '', t: '', ...x };
    const chips = (id, l, on, cle) => `<div class="chips" id="${id}">${l.map(([c, t, i]) => `<button type="button" class="chip ${String(on) === String(c) ? 'on' : ''}" aria-pressed="${String(on) === String(c)}" data-${cle}="${c}">${i ? ico(i) : ''}${t}</button>`).join('')}</div>`;
    ui.ouvrir({
      titre, garde: true, retour: annuler,
      corps: `<label class="champ"><span>Quoi</span><textarea class="saisie zone" id="ae-t" rows="2" maxlength="140" placeholder="Ex. : maillot de bain, faire garder le chat">${esc(e.t)}</textarea></label>
        <div class="champ"><span>Type</span>${chips('ae-type', [['', 'À faire', 'crayon'], ['valise', 'Valise', 'valise']], e.type || '', 'type')}</div>
        <div class="champ"><span>Quand</span>${chips('ae-j', GROUPES, e.j, 'j')}</div>
        ${cond ? `<div class="champ"><span>Pour quels voyages</span>${chips('ae-si', CONDITIONS, e.si || '', 'si')}</div>` : ''}
        ${garder === null ? '' : `<label class="case grande"><input type="checkbox" id="ae-garder" ${garder ? 'checked' : ''}><span>Garder pour les prochains voyages</span></label>`}
        <div class="erreur" id="ae-err" role="alert"></div>
        ${supprimer ? `<button class="lien-ajout" id="ae-suppr" style="color:var(--c-erreur)">${ico('poubelle')}${esc(supprimer)}</button>` : ''}`,
      pied: `<button class="bouton ligne" id="ae-non">Annuler</button><button class="bouton plein" id="ae-ok">Enregistrer</button>`
    });
    const f = $('#f-corps'); f.onclick = f.onchange = null;
    f.querySelectorAll('.chips .chip').forEach(b => { b.onclick = () => b.parentNode.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); }); });
    $('#ae-non').onclick = annuler;
    if ($('#ae-suppr')) $('#ae-suppr').onclick = () => retour(null);
    $('#ae-ok').onclick = () => {
      const t = $('#ae-t').value.replace(/\s+/g, ' ').trim(); if (!t) return ($('#ae-err').textContent = 'Écris ce qu’il faut faire ou emporter.');
      const r = { ...e, t, j: +$('#ae-j .chip.on').dataset.j }, type = $('#ae-type .chip.on').dataset.type;
      if (type) r.type = type; else delete r.type;
      if (cond) { const si = $('#ae-si .chip.on').dataset.si; if (si) r.si = si; else delete r.si; } else if (!r.si) delete r.si;
      const refus = retour(r, $('#ae-garder') ? $('#ae-garder').checked : false);
      if (typeof refus === 'string') $('#ae-err').textContent = refus;
    };
  };

  /** pays de destination (hors pays de départ) */
  const destinations = v => { const dep = v.etapes[0] && v.etapes[0].cc; return [...new Set(Od.villesVoyage(v).map(c => c.cc))].filter(c => c !== dep); };
  function tous(v) {
    const d = destinations(v), P = Od.Pays;
    const horsUE = d.some(c => !P.UE.has(c)), ue = d.some(c => P.UE.has(c));
    const horsEuro = d.some(c => P.horsEuro(c)), avion = v.trajets.some(t => Od.modesTrajet(t).includes('avion'));
    const ok = s => !s || (s === 'horsUE' && horsUE) || (s === 'UE' && ue) || (s === 'horsEuro' && horsEuro) || (s === 'avion' && avion);
    const om = d.some(c => Od.OUTRE_MER.has(c)); // outre-mer : dans l'UE, mais vaccins à vérifier (Guyane surtout)
    // la condition ne masque jamais un élément déjà coché
    return [...modele.filter(x => (ok(x.si) || (x.id === 'a3' && om) || fait(v, x.id)) && !(v.remplaces || []).includes(x.id)), ...(v.avantPerso || [])];
  }
  /** éléments du voyage ; pour un voyage terminé, seulement ce qui avait été coché */
  const taches = v => { const l = tous(v).filter(x => !retire(v, x.id)); return v.statut === 'prevu' ? l : l.filter(x => fait(v, x.id)); };
  const compte = (v, l) => `${l.filter(x => fait(v, x.id)).length}/${l.length}`;
  A.valise = v => { const l = taches(v).filter(estValise); return { total: l.length, faits: l.filter(x => fait(v, x.id)).length, manquants: l.filter(x => !fait(v, x.id)).map(x => x.t) }; };
  const echeance = (v, j) => {
    if (!v.debut) return null;
    const d = new Date(Od.debutPeriode(v.debut) + 'T12:00:00'); d.setDate(d.getDate() - j); return d;
  };

  /** résumé dans la fiche du voyage */
  A.section = v => {
    const l = taches(v), va = l.filter(estValise); if (!l.length) return '';
    const bv = t => `<button class="bouton ligne" data-avant="${v.id}" data-vue="valise">${ico('valise')}${t}</button>`;
    if (v.statut !== 'prevu') return `<div class="section-titre">Préparatifs et valise</div><button class="bouton ligne" style="width:100%" data-avant="${v.id}" data-vue="tout">${ico('valise')}Revoir la liste (${l.length})</button>`;
    if (Od.enCours(v)) return `<div class="section-titre">Valise · <span class="num">${compte(v, va)}</span></div><div class="col-boutons">${bv('Ouvrir la valise')}</div>`;
    const n = l.filter(x => fait(v, x.id)).length;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const retard = l.filter(x => !fait(v, x.id)).filter(x => { const e = echeance(v, x.j); return e && e < auj; }).length;
    return `<div class="section-titre">Préparatifs et valise · <span class="num">${n}/${l.length}</span></div>
      <div class="jauge"><i style="width:${(n / l.length * 100).toFixed(1)}%"></i></div>
      ${retard ? `<p class="ligne-info" style="color:var(--c-alerte)">${retard} élément${retard > 1 ? 's' : ''} en retard</p>` : ''}
      <div class="av-boutons"><button class="bouton ligne" data-avant="${v.id}" data-vue="tout">${ico('calendrier')}Tout</button>${bv(`Valise <span class="num">${compte(v, va)}</span>`)}</div>
      ${Od.Alarme ? Od.Alarme.section(v) : ''}`;
  };

  /* ---------- La liste (vue : 'tout' ou 'valise') ---------- */
  function ouvrirListe(vid, vue = 'tout', y = 0) {
    const v = trouver(vid); if (!v) return;
    migrer(v);
    if (Od.Alarme) Od.Alarme.marquerVue(v);
    const complet = taches(v), dest = destinations(v), fini = v.statut !== 'prevu', valise = vue === 'valise';
    const l = valise ? complet.filter(estValise) : complet;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const revenir = () => ouvrirListe(vid, vue, +$('#f-corps').dataset.y || 0);
    const ligne = x => {
      const ok = fait(v, x.id), e = echeance(v, x.j), tard = !fini && !Od.enCours(v) && !ok && e && e < auj;
      const actions = [];
      if (x.lien && L[x.lien]) actions.push(`<a class="mini-lien" href="${esc(L[x.lien])}" data-externe>${ico('externe')}site</a>`);
      if (x.act === 'pays') dest.forEach(c => actions.push(`<button class="mini-lien" data-av-pays="${c}">${ico('globe')}${esc(Od.nomPays(c))}</button>`));
      if (x.act === 'valise' || x.act === 'resa') actions.push(`<button class="mini-lien" data-av-act="${x.act}">${ico(x.act === 'valise' ? 'valise' : 'document')}${x.act === 'valise' ? 'valise' : 'réservations'}</button>`);
      return `<div class="av-ligne ${tard ? 'tard' : ''}"><div class="av-tete"><label class="case grande"><input type="checkbox" data-av-coche="${esc(x.id)}" ${ok ? 'checked' : ''} ${fini ? 'disabled' : ''}><span class="${ok ? 'fait' : ''}">${esc(x.t)}</span>${!valise && estValise(x) ? `<em class="av-type" title="À mettre dans la valise">${ico('valise')}</em>` : ''}</label>
        ${fini ? '' : `<button class="mini" data-av-edit="${esc(x.id)}" aria-label="Modifier « ${esc(x.t)} »">${ico('crayon')}</button>`}</div>
        ${actions.length && !fini ? `<div class="av-actions">${actions.join('')}</div>` : ''}</div>`;
    };
    const groupe = (g, j) => {
      const e = echeance(v, j);
      return g.length ? `<div class="section-titre">${nomGroupe(j)}${e ? ` · ${j ? 'avant le' : 'le'} ${Od.dateCourte(e)}` : ''}</div>${g.map(ligne).join('')}` : '';
    };
    // dans la vue Valise, ce qui est coché descend en bas (à l'ouverture seulement : rien ne bouge sous le doigt)
    const corps = GROUPES.map(([j]) => groupe(l.filter(x => +x.j === j && !(valise && fait(v, x.id))), j)).join('')
      + (valise && l.some(x => fait(v, x.id)) ? `<div class="section-titre">Déjà dans la valise</div>${l.filter(x => fait(v, x.id)).map(ligne).join('')}` : '');
    const retires = fini ? [] : tous(v).filter(x => retire(v, x.id) && (!valise || estValise(x)));
    const onglet = (k, t, i, q) => `<button class="chip ${vue === k ? 'on' : ''}" aria-pressed="${vue === k}" data-av-vue="${k}">${ico(i)}${t} <span class="num" data-n="${k}">${compte(v, q)}</span></button>`;
    ui.ouvrir({
      titre: `Préparatifs · ${v.titre}`, pleine: true, retour: () => ui.detailVoyage(vid),
      corps: `<div class="chips av-vues" role="group" aria-label="Afficher">${onglet('tout', 'Tout', 'calendrier', complet)}${onglet('valise', 'Valise', 'valise', complet.filter(estValise))}</div>
        ${!v.debut ? '<p class="ligne-info">Indique la date de départ du voyage pour voir les échéances.</p>' : ''}
        ${dest.length && !valise ? `<p class="ligne-info">Destination${dest.length > 1 ? 's' : ''} : ${dest.map(c => esc(Od.nomPays(c))).join(', ')}.</p>` : ''}
        ${corps || '<p class="ligne-info">Rien ici pour l’instant.</p>'}
        ${valise && !fini && l.some(x => fait(v, x.id)) ? '<button class="lien-ajout" id="av-raz">Tout décocher (pour le retour)</button>' : ''}
        ${retires.length ? `<details class="av-retires"><summary>Retirés de ce voyage (<span class="num">${retires.length}</span>)</summary>${retires.map(x => `<div class="va-ligne"><span style="flex:1">${esc(x.t)}</span><button class="mini-lien" data-av-remettre="${esc(x.id)}">${ico('plus')}Remettre</button></div>`).join('')}</details>` : ''}`,
      pied: `<button class="bouton ligne" id="av-retour">Voyage</button>${fini ? '' : `<button class="bouton plein" id="av-ajout">${ico('plus')}Ajouter</button>`}`
    });
    const f = $('#f-corps'); f.scrollTop = y; f.dataset.y = y;
    const aller = x => { f.dataset.y = f.scrollTop; editer(v, x, vue, revenir); };
    $('#av-retour').onclick = () => ui.detailVoyage(vid);
    if ($('#av-ajout')) $('#av-ajout').onclick = () => aller(null);
    if ($('#av-raz')) $('#av-raz').onclick = () => {
      const avant = { ...v.avant };
      complet.filter(estValise).forEach(x => { delete v.avant[x.id]; }); sauver(v); ouvrirListe(vid, vue);
      ui.annulable('Valise décochée', () => { const w = trouver(vid); if (!w) return; w.avant = avant; sauver(w); rouvrir(vid, vue); });
    };
    f.onchange = e => {
      const c = e.target.closest('[data-av-coche]'); if (!c) return;
      v.avant = v.avant || {}; if (c.checked) v.avant[c.dataset.avCoche] = true; else delete v.avant[c.dataset.avCoche];
      c.nextElementSibling.classList.toggle('fait', c.checked); c.closest('.av-ligne').classList.remove('tard');
      f.querySelector('[data-n=tout]').textContent = compte(v, complet); f.querySelector('[data-n=valise]').textContent = compte(v, complet.filter(estValise));
      sauver(v);
    };
    f.onclick = e => {
      const q = s => e.target.closest(s); let b;
      if ((b = q('[data-av-vue]'))) return ouvrirListe(vid, b.dataset.avVue);
      if ((b = q('[data-av-pays]'))) return ui.fichePays(b.dataset.avPays);
      if ((b = q('[data-av-act]'))) { if (b.dataset.avAct === 'valise') return ouvrirListe(vid, 'valise'); ui.detailVoyage(vid); const r = document.querySelector('[data-aller="billets"]'); if (r) r.click(); return; }
      if ((b = q('[data-av-remettre]'))) { const x = tous(v).find(z => z.id === b.dataset.avRemettre); remettre(vid, b.dataset.avRemettre); ouvrirListe(vid, vue, f.scrollTop); ui.toast(`« ${x.t} » remis · ${nomGroupe(x.j)}`); return; }
      if ((b = q('[data-av-edit]'))) aller(complet.find(x => x.id === b.dataset.avEdit));
    };
  }
  A.ouvrir = ouvrirListe;
  /** après « Annuler » : redessine seulement si la liste est encore à l'écran */
  const rouvrir = (vid, vue) => { if (ui.ouverte() && $('#av-retour')) ouvrirListe(vid, vue, $('#f-corps').scrollTop); };
  const remettre = (vid, id) => { const v = trouver(vid); if (!v) return; v.retires = (v.retires || []).filter(i => i !== id); sauver(v); };

  /** Ajout (x null) ou modification d'un élément depuis un voyage */
  function editer(v, x, vue, revenir) {
    const enBase = x && modele.some(m => m.id === x.id);
    A.editer({
      titre: x ? 'Modifier' : 'Ajouter', x: x || (vue === 'valise' ? { type: 'valise' } : {}), cond: false, garder: !!enBase, supprimer: x ? 'Retirer de ce voyage' : null, annuler: revenir,
      retour: (r, garder) => {
        if (!r) {
          v.retires = [...(v.retires || []).filter(i => i !== x.id), x.id]; sauver(v); revenir();
          return ui.annulable(`« ${x.t} » retiré`, () => { remettre(v.id, x.id); rouvrir(v.id, vue); });
        }
        const autre = tous(v).find(z => (!x || z.id !== x.id) && meme(z.t, r.t) && (z.type || '') === (r.type || ''));
        if (autre && !retire(v, autre.id)) return `Déjà dans la liste : ${nomGroupe(autre.j).toLowerCase()}.`;
        if (autre && !x) { remettre(v.id, autre.id); revenir(); return ui.toast(`« ${autre.t} » était retiré : le voilà remis · ${nomGroupe(autre.j)}`); }
        const { perso, src, ...net } = r;
        const cible = garder ? (enBase ? x.id : src && modele.some(m => m.id === src) ? src : 'm' + Od.id()) : null;
        if (garder) {
          if (x && !enBase) { v.avantPerso = v.avantPerso.filter(z => z.id !== x.id); v.remplaces = (v.remplaces || []).filter(i => i !== cible); suivre(v, x.id, cible); }
          A.majModele(modele.some(m => m.id === cible) ? modele.map(m => (m.id === cible ? { ...net, id: cible } : m)) : [...modele, { ...net, id: cible }]);
        } else if (enBase) {
          const id = 'p' + Od.id();
          v.avantPerso = [...(v.avantPerso || []), { ...net, id, perso: true, src: x.id }]; v.remplaces = [...(v.remplaces || []), x.id]; suivre(v, x.id, id);
        } else if (x) v.avantPerso = v.avantPerso.map(z => (z.id === x.id ? { ...r, perso: true } : z));
        else v.avantPerso = [...(v.avantPerso || []), { ...net, id: 'p' + Od.id(), perso: true }];
        sauver(v); revenir();
        ui.toast(`« ${r.t} » · ${nomGroupe(r.j)}${garder ? ' · tous les voyages' : ''}`);
      }
    });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-avant]'); if (b) { e.stopPropagation(); A.pret.then(() => ouvrirListe(b.dataset.avant, b.dataset.vue || 'tout')); } }, true);
  A._tests = { taches, destinations, fusion, migrer };
})();
