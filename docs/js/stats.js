/* Odyssée — onglet Statistiques : pays, villes, années, durées, transports et records (voyages réalisés) */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const S = Od.Stats = {};
  let infos = {};
  fetch('./data/pays-infos.json').then(r => r.json()).then(j => { infos = j; if (ui.ongletActif && ui.ongletActif() === 'stats') S.afficher(); }).catch(() => {});
  const ouverts = {};

  const drapeau = cc => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '');
  const jour = s => new Date(s + 'T12:00:00');
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const pluriel = (n, mot, pl = mot + 's') => `${Od.nombre(n)} ${n > 1 ? pl : mot}`;
  /** « 2 j », « 3 jours », « 2 nuits » → nombre de jours ; sinon 0 */
  const joursDuree = t => { const m = String(t || '').match(/(\d+(?:[.,]\d+)?)\s*(j|jour|nuit)/i); return m ? +m[1].replace(',', '.') : 0; };

  /** durée du voyage en jours, seulement si les deux dates sont au jour près */
  const duree = v => {
    if (Od.precision(v.debut) !== 'jour') return null;
    const f = v.fin && Od.precision(v.fin) === 'jour' ? v.fin : v.debut;
    return Math.max(1, Math.round((jour(f) - jour(v.debut)) / 864e5) + 1);
  };
  /** villes de destination : étapes sauf le départ (et le retour au point de départ) + escales visitées, avec jours estimés */
  function sejours(v) {
    const et = v.etapes.filter(Boolean), dep = et[0];
    const memeQueDep = c => dep && Od.cleVille(c) === Od.cleVille(dep);
    const dest = et.slice(1).filter((c, i, l) => !(i === l.length - 1 && memeQueDep(c)));
    const esc = [];
    v.trajets.forEach(t => (t.escales || []).forEach(e => { if (e.compte && e.ville) esc.push({ c: e.ville, j: joursDuree(e.duree) }); }));
    const d = duree(v), l = [];
    let reste = d;
    esc.forEach(e => { l.push({ c: e.c, j: d == null ? null : e.j }); if (d != null) reste -= e.j; });
    const parEtape = d == null || !dest.length ? null : Math.max(0, reste) / dest.length;
    dest.forEach(c => l.push({ c, j: parEtape }));
    if (!l.length && dep) l.push({ c: dep, j: d });   // voyage sans destination distincte (boucle locale)
    return l;
  }
  /** ville de départ la plus fréquente = « chez toi » */
  function maison(faits) {
    const n = new Map();
    faits.forEach(v => { const c = v.etapes[0]; if (c) { const k = Od.cleVille(c); n.set(k, { c, n: ((n.get(k) || {}).n || 0) + 1 }); } });
    return [...n.values()].sort((a, b) => b.n - a.n)[0]?.c || null;
  }

  S.calculer = voyages => {
    const faits = voyages.filter(v => v.statut === 'fait');
    const pays = new Map(), villes = new Map(), annees = new Map(), modes = {}, moisDep = Array(12).fill(0);
    const chez = maison(faits);
    let jours = 0, sansDates = 0, km = 0;
    const rec = { long: null, court: null, loin: null, trajet: null, villes: null, nord: null, sud: null, est: null, ouest: null };
    const garde = (k, val, obj, plus = true) => { if (val == null) return; if (!rec[k] || (plus ? val > rec[k].val : val < rec[k].val)) rec[k] = { val, ...obj }; };
    const premiere = new Map();   // pays → première année
    for (const v of faits.slice().sort((a, b) => (a.debut || '').localeCompare(b.debut || ''))) {
      const an = Od.annee(v) || '—', d = duree(v);
      if (d == null) sansDates++; else { jours += d; garde('long', d, { v }); garde('court', d, { v }, false); }
      if (Od.precision(v.debut) !== 'annee' && v.debut) moisDep[+v.debut.slice(5, 7) - 1]++;
      const A = annees.get(an) || { an, voyages: 0, jours: 0, km: 0, pays: new Set(), nouveaux: new Set() };
      A.voyages++; if (d) A.jours += d;
      const s = sejours(v), vuPays = new Set(), vuVilles = new Set();
      for (const { c, j } of s) {
        const kv = Od.cleVille(c);
        const V = villes.get(kv) || { c, fois: 0, jours: 0, annees: new Set() };
        if (!vuVilles.has(kv)) { V.fois++; V.annees.add(an); vuVilles.add(kv); }
        if (j) V.jours += j; villes.set(kv, V);
        const cc = Od.etat(c.cc), P = pays.get(cc) || { cc, fois: 0, jours: 0, annees: new Set(), villes: new Set(), terr: new Set() };
        if (!vuPays.has(cc)) { P.fois++; P.annees.add(an); vuPays.add(cc); }
        if (cc !== c.cc) P.terr.add(c.cc);
        if (j) P.jours += j; P.villes.add(kv); pays.set(cc, P);
        A.pays.add(cc);
        if (!premiere.has(cc)) { premiere.set(cc, an); A.nouveaux.add(cc); }
        if (chez) garde('loin', Od.distance(chez, c), { c, v });
        garde('nord', c.lat, { c, v }); garde('sud', c.lat, { c, v }, false); garde('est', c.lon, { c, v }); garde('ouest', c.lon, { c, v }, false);
      }
      garde('villes', vuVilles.size, { v });
      v.trajets.forEach((t, i) => {
        let kt = 0;
        for (const sg of Od.segmentsTrajet(v, i)) {
          const k = Od.distance(sg.de, sg.a); kt += k; km += k; A.km += k;
          const M = modes[sg.mode] || (modes[sg.mode] = { n: 0, km: 0 }); M.n++; M.km += k;
        }
        garde('trajet', kt, { de: v.etapes[i], a: v.etapes[i + 1], v });
      });
      annees.set(an, A);
    }
    const continents = new Map();
    for (const P of pays.values()) { const co = (infos[P.cc] || {}).co || '?'; continents.set(co, (continents.get(co) || 0) + 1); }
    const prevus = new Set();
    voyages.filter(v => v.statut === 'prevu').forEach(v => sejours(v).forEach(({ c }) => { const cc = Od.etat(c.cc); if (!pays.has(cc) && !(chez && cc === Od.etat(chez.cc))) prevus.add(cc); }));
    return { faits, pays, villes, annees, modes, moisDep, jours, sansDates, km, rec, continents, prevus, chez };
  };

  const ligne = (attrs, gauche, sous, droite) => `<button class="st-ligne" ${attrs}><span class="st-g">${gauche}${sous ? `<small>${sous}</small>` : ''}</span>${droite ? `<span class="st-d num">${droite}</span>` : ''}</button>`;
  const anneesTxt = s => { const l = [...s].filter(a => a !== '—').sort(); return l.length > 4 ? `${l[0]} à ${l[l.length - 1]} (${l.length} années)` : l.join(', '); };
  const joursTxt = j => (j ? `≈ ${pluriel(Math.round(j), 'jour')}` : '');
  const titreVoyage = v => `${esc(v.titre)} · ${esc(Od.periode(v))}`;

  S.afficher = () => {
    const z = $('#liste-stats'); if (!z) return;
    const t = S.calculer(ui.voyages()), bilan = Od.bilan(ui.voyages());
    if (!t.faits.length) {
      z.innerHTML = `<div class="bientot" style="padding-top:60px">${ico('stats')}<h3>Pas encore de statistiques</h3><p>Elles apparaîtront dès ton premier voyage réalisé.</p></div>`;
      return;
    }
    const pays = [...t.pays.values()].sort((a, b) => b.fois - a.fois || b.jours - a.jours || Od.nomPays(a.cc).localeCompare(Od.nomPays(b.cc), 'fr'));
    const villes = [...t.villes.values()].sort((a, b) => b.fois - a.fois || b.jours - a.jours || a.c.n.localeCompare(b.c.n, 'fr'));
    const annees = [...t.annees.values()].sort((a, b) => b.an.localeCompare(a.an));
    const maxAn = Math.max(1, ...annees.map(a => a.voyages));
    const nbPaysVus = bilan.pays.size; // mêmes totaux que sur la carte (ville de départ comprise)
    const limite = (cle, l, n, rendu) => `${(ouverts[cle] ? l : l.slice(0, n)).map(rendu).join('')}${l.length > n ? `<button class="lien-ajout" data-st-plus="${cle}">${ouverts[cle] ? 'Voir moins' : `Voir les ${l.length}`}</button>` : ''}`;
    const r = t.rec, mx = Math.max(...t.moisDep), moisPref = mx ? t.moisDep.map((n, i) => [n, i]).filter(([n]) => n === mx).map(([, i]) => MOIS[i]) : [];
    const avecDuree = t.faits.length - t.sansDates;

    z.innerHTML = `
      <div class="grille-stats num">
        <div><b>${nbPaysVus}</b><span>pays</span></div><div><b>${bilan.villes.size}</b><span>villes</span></div><div><b>${t.continents.size}</b><span>continent${t.continents.size > 1 ? 's' : ''}</span></div>
        <div><b>${t.faits.length}</b><span>voyages</span></div><div><b>${Od.nombre(t.jours)}</b><span>jours</span></div><div><b>${Od.nombre(t.km)}</b><span>km</span></div>
      </div>
      <p class="ligne-info" style="margin-top:10px">${(t.km / 40075).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} fois le tour de la Terre · ${(nbPaysVus / Od.NB_PAYS_MONDE * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % des pays du monde${t.chez ? ` · départ habituel : ${esc(t.chez.n)}` : ''}${avecDuree ? ` · durée moyenne : ${pluriel(Math.round(t.jours / avecDuree), 'jour')}` : ''}.</p>
      ${t.sansDates ? `<p class="ligne-info">${pluriel(t.sansDates, 'voyage')} sans dates au jour près : ${t.sansDates > 1 ? 'ils ne comptent' : 'il ne compte'} pas dans les jours.</p>` : ''}

      <div class="section-titre">Continents</div>
      <div class="chips">${[...t.continents].sort((a, b) => b[1] - a[1]).map(([co, n]) => `<span class="chip on">${esc(co === '?' ? 'Autre' : co)} · ${n} pays</span>`).join('')}</div>

      <div class="section-titre">Pays · ${t.pays.size}</div>
      ${t.chez && !t.pays.has(t.chez.cc) ? `<p class="ligne-info">Sans compter ${esc(Od.nomPays(t.chez.cc))}, ton pays de départ.</p>` : ''}
      ${limite('pays', pays, 8, P => ligne(`data-st-pays="${P.cc}"`, `${drapeau(P.cc)} ${esc(Od.nomPays(P.cc))}`, `${anneesTxt(P.annees)}${P.villes.size > 1 ? ` · ${P.villes.size} villes` : ''}${P.terr.size ? ` · ${[...P.terr].map(c => esc(Od.nomPays(c))).join(', ')}` : ''}`, `${pluriel(P.fois, 'fois', 'fois')}<small>${joursTxt(P.jours)}</small>`))}

      <div class="section-titre">Villes · ${t.villes.size}</div>
      ${t.chez && !t.villes.has(Od.cleVille(t.chez)) ? `<p class="ligne-info">Sans compter ${esc(t.chez.n)}, ta ville de départ.</p>` : ''}
      ${limite('villes', villes, 8, V => ligne(`data-st-ville="${esc(Od.cleVille(V.c))}"`, `${esc(V.c.n)} <span class="st-pays">${drapeau(V.c.cc)}</span>`, anneesTxt(V.annees), `${pluriel(V.fois, 'fois', 'fois')}<small>${joursTxt(V.jours)}</small>`))}

      <div class="section-titre">Années</div>
      ${limite('annees', annees, 6, A => `<div class="st-an"><div class="st-an-t"><b class="num">${esc(A.an)}</b><span>${pluriel(A.voyages, 'voyage')}${A.jours ? ` · ${pluriel(A.jours, 'jour')}` : ''} · ${Od.nombre(A.km)} km</span></div>
        <div class="jauge"><i style="width:${(A.voyages / maxAn * 100).toFixed(1)}%"></i></div>
        <div class="st-drap">${[...A.pays].map(cc => `<span title="${esc(Od.nomPays(cc))}">${drapeau(cc)}</span>`).join('')}${A.nouveaux.size ? `<small>${pluriel(A.nouveaux.size, 'nouveau pays', 'nouveaux pays')}</small>` : ''}</div></div>`)}

      <div class="section-titre">Transports</div>
      ${Od.MODES.filter(m => t.modes[m]).sort((a, b) => t.modes[b].km - t.modes[a].km).map(m => `<div class="st-mode"><span style="color:${Od.COUL_NUIT[m]}">${ico(m)}</span><span>${Od.NOM_MODE[m]}</span><span class="num">${pluriel(t.modes[m].n, 'trajet')}</span><span class="num">${Od.nombre(t.modes[m].km)} km</span></div>`).join('')}

      <div class="section-titre">Records</div>
      ${r.long ? ligne(`data-st-voyage="${r.long.v.id}"`, 'Le plus long voyage', titreVoyage(r.long.v), pluriel(r.long.val, 'jour')) : ''}
      ${r.court && r.court.v !== r.long?.v ? ligne(`data-st-voyage="${r.court.v.id}"`, 'Le plus court', titreVoyage(r.court.v), pluriel(r.court.val, 'jour')) : ''}
      ${r.loin ? ligne(`data-st-voyage="${r.loin.v.id}"`, `Le plus loin de ${esc(t.chez.n)}`, `${esc(r.loin.c.n)} (${esc(Od.nomPays(r.loin.c.cc))})`, `${Od.nombre(r.loin.val)} km`) : ''}
      ${r.trajet ? ligne(`data-st-voyage="${r.trajet.v.id}"`, 'Le plus long trajet', `${esc(r.trajet.de?.n || '')} → ${esc(r.trajet.a?.n || '')}`, `${Od.nombre(r.trajet.val)} km`) : ''}
      ${r.villes && r.villes.val > 1 ? ligne(`data-st-voyage="${r.villes.v.id}"`, 'Le plus de villes en un voyage', titreVoyage(r.villes.v), pluriel(r.villes.val, 'ville')) : ''}
      ${r.nord ? ligne(`data-st-ville="${esc(Od.cleVille(r.nord.c))}"`, 'Le plus au nord', `${esc(r.nord.c.n)} · ${r.nord.val.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}° N`, '') : ''}
      ${r.sud ? ligne(`data-st-ville="${esc(Od.cleVille(r.sud.c))}"`, 'Le plus au sud', `${esc(r.sud.c.n)} · ${Math.abs(r.sud.val).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}° ${r.sud.val < 0 ? 'S' : 'N'}`, '') : ''}
      ${r.est ? ligne(`data-st-ville="${esc(Od.cleVille(r.est.c))}"`, 'Le plus à l’est', esc(r.est.c.n), '') : ''}
      ${r.ouest ? ligne(`data-st-ville="${esc(Od.cleVille(r.ouest.c))}"`, 'Le plus à l’ouest', esc(r.ouest.c.n), '') : ''}
      ${moisPref.length ? `<div class="st-ligne"><span class="st-g">Mois préféré pour partir<small>${esc(moisPref.join(', '))} (${pluriel(mx, 'départ')})</small></span></div>` : ''}

      ${t.prevus.size ? `<div class="section-titre">Bientôt nouveaux</div><p class="ligne-info">Pays de tes voyages prévus où tu n’es encore jamais allé :</p>
        <div class="chips">${[...t.prevus].map(cc => `<button class="chip" data-st-pays="${cc}">${drapeau(cc)} ${esc(Od.nomPays(cc))}</button>`).join('')}</div>` : ''}
      <p class="ligne-info" style="margin:18px 0 30px">Voyages réalisés uniquement. Les jours par pays et par ville sont estimés : la durée du voyage est répartie entre ses étapes (une escale visitée compte pour la durée indiquée, par exemple « 2 j »).</p>`;
  };

  document.addEventListener('click', e => {
    const z = $('#liste-stats'); if (!z || !z.contains(e.target)) return;
    const p = e.target.closest('[data-st-plus]'); if (p) { ouverts[p.dataset.stPlus] = !ouverts[p.dataset.stPlus]; const y = z.scrollTop; S.afficher(); z.scrollTop = y; return; }
    const pa = e.target.closest('[data-st-pays]'); if (pa) return ui.fichePays(pa.dataset.stPays);
    const vi = e.target.closest('[data-st-ville]'); if (vi) { const V = S.calculer(ui.voyages()).villes.get(vi.dataset.stVille); if (V) ui.ficheVille(V.c); return; }
    const vo = e.target.closest('[data-st-voyage]'); if (vo) return ui.detailVoyage(vo.dataset.stVoyage);
  });
  S._tests = { sejours, duree, joursDuree };
})();
