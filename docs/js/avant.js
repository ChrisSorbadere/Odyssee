/* Odyssée — « Avant de partir » : liste chronologique des préparatifs d'un voyage prévu */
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
  const GROUPES = [[60, 'Deux mois avant'], [30, 'Un mois avant'], [7, 'Une semaine avant'], [1, 'La veille']];
  const CONDITIONS = [['', 'Tous les voyages'], ['horsUE', 'Hors UE'], ['UE', 'Dans l’UE'], ['horsEuro', 'Hors zone euro'], ['avion', 'En avion']];
  // liste de base modifiable (ajouter, retirer, modifier), commune à tous les voyages
  let modele = MODELE.map(x => ({ ...x }));
  Od.lire('avant-modele', null).then(m => { if (Array.isArray(m)) modele = m; });
  A.modele = () => modele.map(x => ({ ...x }));
  A.majModele = async l => { modele = l.filter(x => x && x.t); await Od.ecrire('avant-modele', modele); };
  A.defaut = () => MODELE.map(x => ({ ...x }));
  A.conditions = CONDITIONS; A.groupes = GROUPES;
  const dansModele = t => modele.some(m => Od.norm(m.t) === Od.norm(t));

  /** feuille de saisie d'un préparatif : texte, moment, condition. retour(objet|null pour supprimer) */
  A.editer = ({ titre, x, cond = true, supprimer, retour, annuler }) => {
    const e = { j: 1, si: '', t: '', ...x };
    ui.ouvrir({
      titre, garde: true, retour: annuler,
      corps: `<label class="champ"><span>Préparatif</span><textarea class="saisie zone" id="ae-t" rows="2" maxlength="140">${esc(e.t)}</textarea></label>
        <div class="champ"><span>Quand</span><div class="chips" id="ae-j">${GROUPES.map(([j, t]) => `<button type="button" class="chip ${+e.j === j ? 'on' : ''}" data-j="${j}">${t}</button>`).join('')}</div></div>
        ${cond ? `<div class="champ"><span>Pour quels voyages</span><div class="chips" id="ae-si">${CONDITIONS.map(([c, t]) => `<button type="button" class="chip ${(e.si || '') === c ? 'on' : ''}" data-si="${c}">${t}</button>`).join('')}</div></div>` : ''}
        ${supprimer ? `<button class="lien-ajout" id="ae-suppr" style="color:var(--c-erreur)">${ico('x')}${esc(supprimer)}</button>` : ''}
        <div class="erreur" id="ae-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="ae-non">Annuler</button><button class="bouton plein" id="ae-ok">Enregistrer</button>`
    });
    const f = $('#f-corps');
    f.querySelectorAll('[data-j],[data-si]').forEach(b => { b.onclick = () => b.parentNode.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); });
    $('#ae-non').onclick = annuler;
    if ($('#ae-suppr')) $('#ae-suppr').onclick = () => retour(null);
    $('#ae-ok').onclick = () => {
      const t = $('#ae-t').value.trim(); if (!t) return ($('#ae-err').textContent = 'Écris le préparatif.');
      const r = { ...e, t, j: +$('#ae-j .chip.on').dataset.j };
      if (cond) { const si = $('#ae-si .chip.on').dataset.si; if (si) r.si = si; else delete r.si; }
      retour(r);
    };
  };
  const trouver = id => ui.voyages().find(v => v.id === id);
  const sauver = () => ui.sauverVoyages();

  /** pays de destination (hors pays de départ) */
  const destinations = v => { const dep = v.etapes[0] && v.etapes[0].cc; return [...new Set(Od.villesVoyage(v).map(c => c.cc))].filter(c => c !== dep); };
  function taches(v) {
    const d = destinations(v), P = Od.Pays;
    const horsUE = d.some(c => !P.UE.has(c)), ue = d.some(c => P.UE.has(c));
    const horsEuro = d.some(c => P.horsEuro(c)), avion = v.trajets.some(t => Od.modesTrajet(t).includes('avion'));
    const ok = s => !s || (s === 'horsUE' && horsUE) || (s === 'UE' && ue) || (s === 'horsEuro' && horsEuro) || (s === 'avion' && avion);
    const om = d.some(c => Od.OUTRE_MER.has(c)); // outre-mer : dans l'UE, mais vaccins à vérifier (Guyane surtout)
    return [...modele.filter(x => ok(x.si) || (x.id === 'a3' && om)), ...(v.avantPerso || [])];
  }
  const fait = (v, id) => !!(v.avant && v.avant[id]);
  const echeance = (v, j) => {
    if (!v.debut) return null;
    const d = new Date(Od.debutPeriode(v.debut) + 'T12:00:00'); d.setDate(d.getDate() - j); return d;
  };

  /** résumé dans le détail du voyage */
  A.section = v => {
    if (v.statut !== 'prevu') return '';
    const l = taches(v), n = l.filter(x => fait(v, x.id)).length;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const retard = Od.enCours(v) ? 0 : l.filter(x => !fait(v, x.id)).filter(x => { const e = echeance(v, x.j); return e && e < auj; }).length;
    return `<div class="section-titre">Avant de partir · <span class="num">${n}/${l.length}</span></div>
      <div class="jauge"><i style="width:${(n / l.length * 100).toFixed(1)}%"></i></div>
      ${retard ? `<p class="ligne-info" style="color:var(--c-alerte)">${retard} préparatif${retard > 1 ? 's' : ''} en retard</p>` : ''}
      <button class="bouton ligne" style="width:100%" data-avant="${v.id}">${ico('valise')}Ouvrir la liste des préparatifs</button>`;
  };

  function ouvrirListe(vid) {
    const v = trouver(vid); if (!v) return;
    const l = taches(v), dest = destinations(v);
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const ligne = x => {
      const ok = fait(v, x.id), e = echeance(v, x.j), tard = !Od.enCours(v) && !ok && e && e < auj;
      const actions = [];
      if (x.lien) actions.push(`<a class="mini-lien" href="${esc(L[x.lien])}" data-externe>${ico('externe')}site</a>`);
      if (x.act === 'pays') dest.forEach(c => actions.push(`<button class="mini-lien" data-av-pays="${c}">${ico('globe')}${esc(Od.nomPays(c))}</button>`));
      if (x.act === 'valise' || x.act === 'resa') actions.push(`<button class="mini-lien" data-av-act="${x.act}">${ico(x.act === 'valise' ? 'valise' : 'document')}${x.act === 'valise' ? 'valise' : 'réservations'}</button>`);
      if (x.perso && !dansModele(x.t)) actions.push(`<button class="mini-lien" data-av-base="${x.id}" title="Garder aussi pour les prochains voyages">${ico('plus')}base</button>`);
      actions.push(`<button class="mini-lien" data-av-edit="${x.id}" aria-label="Modifier">${ico('crayon')}modifier</button>`);
      return `<div class="av-ligne ${tard ? 'tard' : ''}"><label class="case grande"><input type="checkbox" data-av-coche="${x.id}" ${ok ? 'checked' : ''}><span class="${ok ? 'fait' : ''}">${esc(x.t)}</span></label>
        ${actions.length ? `<div class="av-actions">${actions.join('')}</div>` : ''}</div>`;
    };
    const corps = GROUPES.map(([j, titre]) => {
      const g = l.filter(x => x.j === j); if (!g.length) return '';
      const e = echeance(v, j);
      return `<div class="section-titre">${titre}${e ? ` · avant le ${Od.dateCourte(e)}` : ''}</div>${g.map(ligne).join('')}`;
    }).join('');
    ui.ouvrir({
      titre: `Avant de partir · ${v.titre}`, pleine: true, retour: () => ui.detailVoyage(vid),
      corps: `${!v.debut ? '<p class="ligne-info">Indique la date de départ du voyage pour voir les échéances.</p>' : ''}
        ${dest.length ? `<p class="ligne-info">Destination${dest.length > 1 ? 's' : ''} : ${dest.map(c => esc(Od.nomPays(c))).join(', ')}.</p>` : ''}
        ${corps}
        <div class="section-titre">Ajouter un préparatif</div>
        <form class="va-ajout" id="av-form"><input type="text" class="saisie" placeholder="Ex. : faire garder le chat" maxlength="100"><button class="mini" type="submit" aria-label="Ajouter">${ico('plus')}</button></form>
        <div class="chips" id="av-quand">${GROUPES.map(([j, t], i) => `<button type="button" class="chip ${i === 3 ? 'on' : ''}" data-j="${j}">${t}</button>`).join('')}</div>
        <p class="ligne-info" style="margin-top:10px">« modifier » sur un préparatif de base le change pour tous les voyages. « + base » garde un ajout pour les prochains voyages. Liste complète : Réglages › Préparatifs de base.</p>`,
      pied: `<button class="bouton ligne" id="av-retour">Voyage</button>`
    });
    $('#av-retour').onclick = () => ui.detailVoyage(vid);
    const f = $('#f-corps');
    f.onchange = e => { const c = e.target.closest('[data-av-coche]'); if (!c) return; v.avant = v.avant || {}; v.avant[c.dataset.avCoche] = c.checked; c.nextElementSibling.classList.toggle('fait', c.checked); c.closest('.av-ligne').classList.remove('tard'); sauver(); };
    f.onclick = e => {
      const p = e.target.closest('[data-av-pays]'); if (p) return ui.fichePays(p.dataset.avPays);
      const a = e.target.closest('[data-av-act]'); if (a) { ui.detailVoyage(vid); const b = document.querySelector(`[data-aller="${a.dataset.avAct === 'valise' ? 'valise' : 'billets'}"]`); if (b) b.click(); return; }
      const bs = e.target.closest('[data-av-base]');
      if (bs) {
        // l'ajout devient un préparatif de base : il quitte la liste propre au voyage (sans doublon), la coche suit
        const x = v.avantPerso.find(y => y.id === bs.dataset.avBase), nid = 'm' + Od.id();
        v.avantPerso = v.avantPerso.filter(y => y !== x);
        if (v.avant && v.avant[x.id]) { v.avant[nid] = true; delete v.avant[x.id]; }
        A.majModele([...modele, { id: nid, j: x.j, t: x.t }]).then(() => { sauver(); ui.toast(`« ${x.t} » ajouté aux préparatifs de base`); ouvrirListe(vid); }); return;
      }
      const ed = e.target.closest('[data-av-edit]'); if (ed) return modifier(v, ed.dataset.avEdit);
      const q = e.target.closest('#av-quand [data-j]'); if (q) $('#av-quand').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === q));
    };
    $('#av-form').onsubmit = e => {
      e.preventDefault();
      const t = e.target.querySelector('input').value.trim(); if (!t) return;
      const j = +($('#av-quand .chip.on') || {}).dataset?.j || 1;
      v.avantPerso = [...(v.avantPerso || []), { id: 'p' + Od.id(), j, t, perso: true }];
      sauver(); ouvrirListe(vid); ui.toast('Préparatif ajouté');
    };
  }
  function modifier(v, id) {
    const perso = (v.avantPerso || []).find(x => x.id === id);
    if (perso) return A.editer({
      titre: 'Préparatif de ce voyage', x: perso, cond: false, supprimer: 'Retirer de ce voyage', annuler: () => ouvrirListe(v.id),
      retour: r => { v.avantPerso = r ? v.avantPerso.map(x => (x.id === id ? r : x)) : v.avantPerso.filter(x => x.id !== id); sauver(); ouvrirListe(v.id); }
    });
    const m = modele.find(x => x.id === id); if (!m) return;
    A.editer({
      titre: 'Préparatif de base (tous les voyages)', x: m, supprimer: 'Retirer de la liste de base', annuler: () => ouvrirListe(v.id),
      retour: async r => { await A.majModele(r ? modele.map(x => (x.id === id ? r : x)) : modele.filter(x => x.id !== id)); ui.toast(r ? 'Préparatif modifié pour tous les voyages' : 'Préparatif retiré de la liste de base'); ouvrirListe(v.id); }
    });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-avant]'); if (b) { e.stopPropagation(); ouvrirListe(b.dataset.avant); } }, true);
  A._tests = { taches, destinations };
})();
