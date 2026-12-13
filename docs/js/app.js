/* Odyssée — interface */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  let voyages = [];
  let reglages = { vue: 'globe', filtres: { annee: '', statut: '', modes: [] } };
  let onglet = 'carte';

  /* ---------- Ciel étoilé ---------- */
  function ciel() {
    const c = $('#ciel'), d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    c.width = w * d; c.height = h * d;
    const x = c.getContext('2d'); x.scale(d, d);
    const g = x.createRadialGradient(w / 2, h * .32, 0, w / 2, h * .32, Math.max(w, h) * .8);
    g.addColorStop(0, '#141c45'); g.addColorStop(1, '#070b1f'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const n = Math.round(w * h / 2600);
    for (let i = 0; i < n; i++) {
      x.globalAlpha = r() * .7 + .15; x.fillStyle = r() > .9 ? '#ffe9b8' : '#fff';
      x.beginPath(); x.arc(r() * w, r() * h, r() * 1.1 + .2, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }

  /* ---------- Navigation ---------- */
  const ONGLETS = [['carte', 'Carte'], ['voyages', 'Voyages'], ['notes', 'Notes'], ['coffre', 'Coffre'], ['liens', 'Liens']];
  function nav() {
    $('#nav').innerHTML = ONGLETS.map(([id, nom]) => `<button data-onglet="${id}" class="${id === onglet ? 'on' : ''}" aria-label="${nom}">${ico(id)}<span>${nom}</span></button>`).join('');
  }
  function aller(id) {
    onglet = id;
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'e-' + id));
    nav();
    if (id === 'carte') Od.Carte.taille();
    if (id === 'voyages') listeVoyages();
    if (id === 'notes' && Od.Notes) Od.Notes.liste();
    if (id === 'liens' && Od.Liens) Od.Liens.liste();
  }
  $('#nav').addEventListener('click', e => { const b = e.target.closest('[data-onglet]'); if (b) aller(b.dataset.onglet); });

  /* ---------- Toast ---------- */
  let tt = 0;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('vu'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('vu'), 2200); }

  /* ---------- Feuille ---------- */
  let surFermeture = null;
  function ouvrir({ titre, corps, pied = '', pleine = false, fermeture = null }) {
    $('#f-titre').textContent = titre;
    $('#f-corps').innerHTML = corps;
    $('#f-corps').scrollTop = 0;
    const p = $('#f-pied'); p.innerHTML = pied; p.hidden = !pied;
    $('#feuille').classList.toggle('pleine', pleine);
    $('#feuille').classList.add('ouvert'); $('#voile').classList.add('ouvert');
    surFermeture = fermeture;
  }
  function fermer() {
    $('#feuille').classList.remove('ouvert'); $('#voile').classList.remove('ouvert');
    const f = surFermeture; surFermeture = null; if (f) f();
  }
  const ouverte = () => $('#feuille').classList.contains('ouvert');
  $('#voile').addEventListener('click', fermer);
  $('#f-fermer').addEventListener('click', fermer);

  /* ---------- Sauvegarde ---------- */
  const sauver = () => Od.ecrire('voyages', voyages);
  const sauverReglages = () => Od.ecrire('reglages', reglages);

  /* ---------- Filtres ---------- */
  const filtreActif = () => { const f = reglages.filtres; return !!(f.annee || f.statut || f.modes.length); };
  function filtrer(l) {
    const f = reglages.filtres;
    return l.filter(v => (!f.annee || Od.annee(v) === f.annee) && (!f.statut || v.statut === f.statut)
      && (!f.modes.length || v.trajets.some(t => Od.modesTrajet(t).some(m => f.modes.includes(m)))));
  }

  /* ---------- Carte ---------- */
  function majCarte() {
    const b = Od.bilan(voyages);
    $('#sous-titre').textContent = `${b.pays.size} pays · ${b.villes.size} ${b.villes.size > 1 ? 'villes' : 'ville'}`;
    $('#stats-carte').innerHTML = `<div><b>${Od.nombre(b.km)}</b><span>km</span></div><div><b>${b.pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</b><span>du monde</span></div><div><b>${b.trajets}</b><span>trajets</span></div>`;
    Od.Carte.donnees(filtrer(voyages), reglages.filtres.modes);
    $('#b-filtre').innerHTML = ico('filtre') + (filtreActif() ? '<span class="pastille"></span>' : '');
    infoCarte();
  }
  function infoCarte() {
    const z = $('#info-carte');
    if (!voyages.length) {
      z.innerHTML = `<div class="carte-info" style="flex-direction:column;align-items:stretch;text-align:center">
        <div class="v" style="font-family:var(--f-titre);font-weight:400">Ton globe attend son premier voyage</div>
        <div class="vide-actions"><button class="bouton plein" style="flex:1" data-act="nouveau">${ico('plus')}Ajouter</button><button class="bouton ligne" style="flex:1" data-act="exemple">Voir un exemple</button></div></div>`;
      return;
    }
    const auj = new Date().toISOString().slice(0, 10);
    const prochain = voyages.filter(v => v.statut === 'prevu' && Od.finPeriode(v.fin || v.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut))[0];
    if (prochain) {
      const dest = prochain.etapes[prochain.etapes.length - 1].n === prochain.etapes[0].n && prochain.etapes.length > 2 ? prochain.etapes[1] : prochain.etapes[prochain.etapes.length - 1];
      z.innerHTML = `<button class="carte-info" data-voyage="${prochain.id}"><div class="ic">${ico(prochain.trajets[0]?.mode || 'avion')}</div><div><div class="k">Prochain départ</div><div class="v">${esc(prochain.titre || dest.n)}</div><div class="d">${esc(Od.date(prochain.debut))} · ${esc(Od.dans(prochain.debut))}</div></div></button>`;
      return;
    }
    const dernier = voyages.filter(v => v.statut === 'fait').sort((a, b) => b.debut.localeCompare(a.debut))[0];
    if (dernier) z.innerHTML = `<button class="carte-info" data-voyage="${dernier.id}"><div class="ic">${ico('etoile')}</div><div><div class="k">Dernier voyage</div><div class="v">${esc(dernier.titre)}</div><div class="d">${esc(Od.periode(dernier))}</div></div></button>`;
    else z.innerHTML = '';
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const act = a.dataset.act;
      if (act === 'nouveau') editeur(null);
      else if (act === 'exemple') { voyages = [...voyages, ...Od.exemple()]; sauver(); tout(); Od.Carte.recentrer(); toast('Exemple ajouté — à effacer depuis Voyages'); }
      else if (act === 'maj') Od.Maj && Od.Maj.verifier(a);
      else if (act === 'effacer-exemple') { voyages = voyages.filter(v => !v.demo); sauver(); tout(); toast('Exemple effacé'); }
      return;
    }
    const v = e.target.closest('[data-voyage]');
    if (v) detailVoyage(v.dataset.voyage);
  });

  function boutonsCarte() {
    $('#b-plus').innerHTML = ico('plus'); $('#b-moins').innerHTML = ico('moins'); $('#b-centre').innerHTML = ico('centre');
    majBoutonVue();
    $('#b-plus').onclick = () => Od.Carte.zoomer(1.8);
    $('#b-moins').onclick = () => Od.Carte.zoomer(1 / 1.8);
    $('#b-centre').onclick = () => Od.Carte.recentrer();
    $('#b-vue').onclick = () => {
      reglages.vue = reglages.vue === 'globe' ? 'atlas' : 'globe'; sauverReglages();
      Od.Carte.setVue(reglages.vue); majBoutonVue();
    };
    $('#b-filtre').onclick = feuilleFiltres;
  }
  function majBoutonVue() {
    const g = reglages.vue === 'globe';
    $('#b-vue').innerHTML = ico(g ? 'carte' : 'globe');
    $('#b-vue').setAttribute('aria-label', g ? 'Passer en vue Atlas' : 'Passer en vue Globe');
    $('#zone-carte').classList.toggle('vue-atlas', !g);
    $('#legende-vue').textContent = g ? '' : 'Monde parcouru';
  }

  /* ---------- Filtres (feuille) ---------- */
  function feuilleFiltres() {
    const f = reglages.filtres;
    const annees = [...new Set(voyages.map(Od.annee).filter(Boolean))].sort().reverse();
    const chip = (grp, val, lab, on, extra = '') => `<button class="chip ${on ? 'on' : ''}" data-f="${grp}" data-v="${esc(val)}" ${extra}>${lab}</button>`;
    const corps = () => `
      <div class="champ"><span>Année</span><div class="chips">${chip('annee', '', 'Toutes', !f.annee)}${annees.map(a => chip('annee', a, a, f.annee === a)).join('')}</div></div>
      <div class="champ"><span>Statut</span><div class="chips">${chip('statut', '', 'Tous', !f.statut)}${chip('statut', 'fait', 'Réalisés', f.statut === 'fait')}${chip('statut', 'prevu', 'Prévus', f.statut === 'prevu')}</div></div>
      <div class="champ"><span>Transports</span><div class="chips">${Od.MODES.map(m => chip('mode', m, ico(m) + Od.NOM_MODE[m], f.modes.includes(m), `style="--chip:${Od.COUL_NUIT[m]}"`)).join('')}</div></div>
      <div class="champ"><span>Légende</span><div class="legende-pts">
        <span><i class="pt-etape"></i>Ville étape</span><span><i class="pastille-esc vis"></i>Escale visitée</span><span><i class="pastille-esc"></i>Escale non visitée</span>
      </div></div>`;
    ouvrir({ titre: 'Filtrer la carte', corps: corps(), pied: `<button class="bouton ligne" data-f="raz">Tout afficher</button><button class="bouton plein" data-f="ok">Voir</button>` });
    const maj = () => { $('#f-corps').innerHTML = corps(); sauverReglages(); majCarte(); };
    filtreClic = e => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      const g = b.dataset.f, v = b.dataset.v;
      if (g === 'ok') return fermer();
      if (g === 'raz') { reglages.filtres = { annee: '', statut: '', modes: [] }; Object.assign(f, reglages.filtres); f.modes = reglages.filtres.modes; }
      if (g === 'annee') f.annee = v;
      if (g === 'statut') f.statut = v;
      if (g === 'mode') f.modes = f.modes.includes(v) ? f.modes.filter(m => m !== v) : [...f.modes, v];
      reglages.filtres = f; maj();
    };
  }
  let filtreClic = null;
  $('#feuille').addEventListener('click', e => { if (filtreClic && e.target.closest('[data-f]')) filtreClic(e); });

  /* ---------- Liste des voyages ---------- */
  function ligneVoyage(v) {
    const modes = [...new Set(v.trajets.flatMap(Od.modesTrajet))];
    const via = v.trajets.flatMap(t => (t.escales || []).map(e => e.ville?.n)).filter(Boolean);
    return `<button class="voyage" data-voyage="${v.id}"><div class="txt"><div class="t">${esc(v.titre)}</div>
      <div class="p">${esc(Od.resumeItineraire(v))}${via.length ? ' · via ' + esc(via.join(', ')) : ''}</div>
      <div class="p">${esc(Od.periode(v))}</div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">${v.statut === 'prevu' ? '<span class="etiquette">prévu</span>' : ''}<div class="modes">${modes.map(m => ico(m)).join('')}</div></div></button>`;
  }
  function listeVoyages() {
    const b = Od.bilan(voyages);
    const z = $('#liste-voyages');
    if (!voyages.length) {
      z.innerHTML = `<div class="bientot" style="padding-top:60px">${ico('voyages')}<h3>Aucun voyage</h3><p>Ajoute ton premier voyage, ou regarde un exemple pour découvrir l'appli.</p>
        <div class="vide-actions"><button class="bouton plein" data-act="nouveau">${ico('plus')}Ajouter</button><button class="bouton ligne" data-act="exemple">Voir un exemple</button></div></div>
        <div class="pied"><button class="bouton ligne" data-act="maj" style="margin-bottom:14px">${ico('etoile')}Rechercher une mise à jour</button><br>Odyssée v${Od.VERSION}</div>`;
      return;
    }
    const maxKm = Math.max(1, ...Object.values(b.kmMode));
    const barres = Od.MODES.filter(m => b.kmMode[m]).sort((x, y) => b.kmMode[y] - b.kmMode[x]).map(m =>
      `<div class="l"><span style="color:${Od.COUL_NUIT[m]}">${ico(m)}</span><span>${Od.NOM_MODE[m]}</span><div class="j"><i style="width:${(b.kmMode[m] / maxKm * 100).toFixed(1)}%;background:${Od.COUL_NUIT[m]}"></i></div><span class="km num">${Od.nombre(b.kmMode[m])} km</span></div>`).join('');
    const avenir = voyages.filter(v => v.statut === 'prevu').sort((a, c) => a.debut.localeCompare(c.debut));
    const faits = voyages.filter(v => v.statut === 'fait').sort((a, c) => c.debut.localeCompare(a.debut));
    const parAn = {};
    faits.forEach(v => (parAn[Od.annee(v) || '—'] = parAn[Od.annee(v) || '—'] || []).push(v));
    z.innerHTML = `
      ${voyages.some(v => v.demo) ? `<div class="bandeau">Voyages d'exemple affichés<button class="bouton ligne" data-act="effacer-exemple">Effacer</button></div>` : ''}
      <div class="grille-stats num">
        <div><b>${b.pays.size}</b><span>pays</span></div><div><b>${b.villes.size}</b><span>villes</span></div><div><b>${b.pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</b><span>du monde</span></div>
        <div><b>${Od.nombre(b.km)}</b><span>km</span></div><div><b>${b.trajets}</b><span>trajets</span></div><div><b>${b.voyages}</b><span>voyages</span></div>
      </div>
      ${barres ? `<div class="barres">${barres}</div>` : ''}
      ${avenir.length ? `<div class="section-titre">À venir</div>${avenir.map(ligneVoyage).join('')}` : ''}
      ${Object.keys(parAn).sort().reverse().map(a => `<div class="section-titre">${esc(a)}</div>${parAn[a].map(ligneVoyage).join('')}`).join('')}
      <div class="pied"><button class="bouton ligne" data-act="maj" style="margin-bottom:14px">${ico('etoile')}Rechercher une mise à jour</button><br>Odyssée v${Od.VERSION}<br>Cartes : Natural Earth · Villes : GeoNames (CC BY 4.0)<br>Polices Jost et Fraunces (OFL) · Icônes Lucide (ISC)</div>`;
  }
  $('#b-nouveau').innerHTML = ico('plus') + 'Nouveau';
  $('#b-nouveau').onclick = () => editeur(null);

  /* ---------- Détail d'un voyage ---------- */
  function itineraire(v) {
    let h = '<div class="iti">';
    v.etapes.forEach((e, i) => {
      h += `<div class="e"><span class="pt"></span><b>${esc(e.n)}</b><span>${esc(Od.nomPays(e.cc))}</span></div>`;
      const t = v.trajets[i];
      if (t) {
        const segs = Od.segmentsTrajet(v, i), es = t.escales || [];
        const ligneSeg = s => `<div class="m"><span style="color:${Od.COUL_NUIT[s.mode]}">${ico(s.mode)}</span>${Od.NOM_MODE[s.mode]} · <span class="num">${Od.nombre(Od.distance(s.de, s.a))} km</span></div>`;
        h += `<div class="t">${segs.map((s, j) => ligneSeg(s) + (es[j] ? `<div class="esc"><i class="pastille-esc ${es[j].compte ? 'vis' : ''}"></i>escale à ${esc(es[j].ville.n)}${es[j].duree ? ' (' + esc(es[j].duree) + ')' : ''} · ${es[j].compte ? 'visitée' : 'non visitée'}</div>` : '')).join('')}</div>`;
      }
    });
    return h + '</div>';
  }
  function detailVoyage(id) {
    const v = voyages.find(x => x.id === id); if (!v) return;
    const coul = v.statut === 'prevu' ? '#f4c46b' : '#7fd6c2';
    ouvrir({
      titre: v.titre,
      corps: `<div class="statut"><i style="background:${coul}"></i>${v.statut === 'prevu' ? 'Prévu' : 'Réalisé'}${v.demo ? ' · exemple' : ''}</div>
        <div class="ligne-info">${esc(Od.periode(v))} · <span class="num">${Od.nombre(Od.kmVoyage(v))} km</span></div>${itineraire(v)}${Od.Notes ? Od.Notes.section({ type: 'voyage', voyageId: v.id }) : ''}`,
      pied: `<button class="bouton ligne" id="d-voir">${ico('oeil')}Carte</button><button class="bouton ligne" id="d-modif">${ico('crayon')}Modifier</button><button class="bouton danger" id="d-suppr" aria-label="Supprimer">${ico('poubelle')}</button>`
    });
    $('#d-voir').onclick = () => { fermer(); aller('carte'); setTimeout(() => Od.Carte.cibler(v), 60); };
    $('#d-modif').onclick = () => editeur(v);
    $('#d-suppr').onclick = () => {
      $('#f-pied').innerHTML = `<button class="bouton ligne" id="d-non">Annuler</button><button class="bouton danger" id="d-oui">Supprimer ce voyage</button>`;
      $('#d-non').onclick = () => detailVoyage(id);
      $('#d-oui').onclick = () => { voyages = voyages.filter(x => x.id !== id); sauver(); fermer(); tout(); toast('Voyage supprimé'); };
    };
  }

  /* ---------- Fiches pays / ville ---------- */
  function fichePays(cc, nom) {
    const b = Od.bilan(voyages);
    const vs = voyages.filter(v => Od.villesVoyage(v).some(c => c.cc === cc) || v.trajets.some(t => (t.escales || []).some(e => e.ville.cc === cc)));
    const villes = [...b.villes.values()].filter(c => c.cc === cc);
    const statut = b.pays.has(cc) ? ['Visité', '#7fd6c2'] : b.prevus.has(cc) ? ['Prévu', '#f4c46b'] : ['Pas encore visité', '#97a0c8'];
    ouvrir({
      titre: Od.nomPays(cc) || nom,
      corps: `<div class="statut"><i style="background:${statut[1]}"></i>${statut[0]}</div>
        ${villes.length ? `<div class="section-titre" style="margin-top:8px">Villes visitées</div><div class="liste-simple">${villes.map(c => `<span class="puce">${esc(c.n)}</span>`).join('')}</div>` : ''}
        ${vs.length ? `<div class="section-titre">Voyages</div>${vs.map(ligneVoyage).join('')}` : '<p class="ligne-info">Aucun voyage enregistré dans ce pays.</p>'}
        ${Od.Notes ? Od.Notes.section({ type: 'pays', cc }) : ''}`
    });
  }
  function ficheVille(c) {
    const cle = Od.cleVille(c);
    const etape = voyages.filter(v => v.etapes.some(e => Od.cleVille(e) === cle));
    const escale = voyages.filter(v => !etape.includes(v) && v.trajets.some(t => (t.escales || []).some(e => Od.cleVille(e.ville) === cle)));
    ouvrir({
      titre: c.n,
      corps: `<div class="ligne-info">${esc(Od.nomPays(c.cc))}</div>
        ${etape.length ? `<div class="section-titre" style="margin-top:8px">Étape de ${etape.length} voyage${etape.length > 1 ? 's' : ''}</div>${etape.map(ligneVoyage).join('')}` : ''}
        ${escale.length ? `<div class="section-titre">Escale</div>${escale.map(ligneVoyage).join('')}` : ''}
        ${Od.Notes ? Od.Notes.section({ type: 'ville', ville: { n: c.n, cc: c.cc, lat: c.lat, lon: c.lon } }) : ''}`
    });
  }

  /* ---------- Champ de dates (clavier + calendrier, précision jour / mois / année) ---------- */
  const PH_DATE = { jour: 'JJ/MM/AAAA', mois: 'MM/AAAA', annee: 'AAAA' };
  function blocDates(groupe, prec, champs) {
    const seg = [['jour', 'Jour précis'], ['mois', 'Mois'], ['annee', 'Année']].map(([v, t]) => `<button type="button" data-prec="${v}" class="${prec === v ? 'on' : ''}">${t}</button>`).join('');
    return `<div class="champ"><span>Dates connues</span><div class="segment" data-groupe-dates="${groupe}">${seg}</div></div>
      <div class="${champs.length > 1 ? 'deux' : ''}">${champs.map(c => `<label class="champ"><span>${c.label}</span><div class="date-champ">
        <input type="text" inputmode="numeric" autocomplete="off" id="${c.id}" data-date-prec="${prec}" data-groupe="${groupe}" placeholder="${PH_DATE[prec]}" value="${esc(c.txt)}">
        <button type="button" class="mini cal" data-cal="${c.id}" ${prec !== 'jour' ? 'hidden' : ''} aria-label="Choisir dans le calendrier">${ico('calendrier')}</button>
        <input type="date" class="date-natif" data-pour="${c.id}" tabindex="-1" aria-hidden="true"></div></label>`).join('')}</div>`;
  }
  const declencher = el => el.dispatchEvent(new Event('input', { bubbles: true }));
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.datePrec) { const v = Od.masqueDate(t.value, t.dataset.datePrec); if (v !== t.value) t.value = v; }
  }, true);
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-groupe-dates] [data-prec]');
    if (p) {
      const seg = p.parentNode, g = seg.dataset.groupeDates, nv = p.dataset.prec;
      seg.querySelectorAll('[data-prec]').forEach(b => b.classList.toggle('on', b === p));
      document.querySelectorAll(`input[data-groupe="${g}"]`).forEach(i => {
        const iso = Od.lireSaisieDate(i.value, i.dataset.datePrec);
        i.dataset.datePrec = nv; i.placeholder = PH_DATE[nv];
        i.value = iso ? Od.saisieDepuisIso(Od.versPrecision(iso, nv), nv) : (nv === 'annee' ? (i.value.match(/\d{4}$/) || [''])[0] : '');
        const c = document.querySelector(`[data-cal="${i.id}"]`); if (c) c.hidden = nv !== 'jour';
        declencher(i);
      });
      return;
    }
    const c = e.target.closest('[data-cal]');
    if (c) {
      const n = document.querySelector(`[data-pour="${c.dataset.cal}"]`), champ = document.getElementById(c.dataset.cal);
      const iso = Od.lireSaisieDate(champ.value, 'jour'); n.value = iso || '';
      try { n.showPicker(); } catch { n.click(); }
    }
  }, true);
  document.addEventListener('change', e => {
    const n = e.target;
    if (!n.classList || !n.classList.contains('date-natif') || !n.value) return;
    const champ = document.getElementById(n.dataset.pour);
    champ.value = Od.saisieDepuisIso(n.value, 'jour'); declencher(champ);
  });

  /* ---------- Éditeur de voyage ---------- */
  let ed = null, edOrig = null;
  const villeOk = v => v && typeof v.lat === 'number';
  function editeur(v) {
    edOrig = v;
    ed = v ? JSON.parse(JSON.stringify(v)) : { titre: '', statut: 'fait', debut: '', fin: '', etapes: [null, null], trajets: [{ mode: 'avion', escales: [] }] };
    const prec = Od.precision(ed.debut) || 'jour';
    ed.dates = { prec, debut: Od.saisieDepuisIso(ed.debut, prec), fin: Od.saisieDepuisIso(ed.fin, prec) };
    ouvrir({ titre: v ? 'Modifier le voyage' : 'Nouveau voyage', corps: '', pleine: true, pied: `<button class="bouton ligne" id="ed-annuler">Annuler</button><button class="bouton plein" id="ed-ok">Enregistrer</button>` });
    rendreEditeur();
    $('#ed-annuler').onclick = () => (edOrig ? detailVoyage(edOrig.id) : fermer());
    $('#ed-ok').onclick = enregistrer;
  }
  function champVille(chemin, val, ph) {
    const ok = villeOk(val);
    return `<div class="ville-champ ${ok ? 'ok' : ''}" data-chemin="${chemin}"><input type="text" autocomplete="off" spellcheck="false" placeholder="${ph}" value="${esc(ok ? val.n : (val && val.texte) || '')}" aria-label="${ph}"><span class="pays">${ok ? esc(Od.nomPays(val.cc)) : ''}</span></div>`;
  }
  function htmlAjouts() {
    const n = ed.etapes.length;
    const retour = villeOk(ed.etapes[0]) && villeOk(ed.etapes[n - 1]) && Od.cleVille(ed.etapes[n - 1]) !== Od.cleVille(ed.etapes[0]);
    return `<button class="lien-ajout" data-ed="etape">${ico('plus')}Ajouter une étape</button>${retour ? `<button class="lien-ajout" data-ed="retour">${ico('voyages')}Retour à ${esc(ed.etapes[0].n)}</button>` : ''}`;
  }
  function rendreEditeur() {
    const corps = $('#f-corps');
    const n = ed.etapes.length;
    let it = '';
    ed.etapes.forEach((e, i) => {
      it += `<div class="ed-etape"><div class="ed-ligne">${champVille('e:' + i, e, i === 0 ? 'Ville de départ' : i === n - 1 ? 'Ville d’arrivée' : 'Étape')}${n > 2 ? `<button class="mini" data-ed="suppr-etape" data-i="${i}" aria-label="Retirer l'étape">${ico('x')}</button>` : ''}</div></div>`;
      const t = ed.trajets[i];
      if (t) {
        const puces = (actif, attrs) => `<div class="chips">${Od.MODES.map(m => `<button class="chip ${actif === m ? 'on' : ''}" style="--chip:${Od.COUL_NUIT[m]}" ${attrs} data-m="${m}" aria-label="${Od.NOM_MODE[m]}">${ico(m)}${actif === m ? Od.NOM_MODE[m] : ''}</button>`).join('')}</div>`;
        const ne = t.escales.length;
        it += `<div class="ed-trajet">${ne ? '<div class="ed-label">Jusqu’à la 1<sup>re</sup> escale</div>' : ''}${puces(t.mode, `data-ed="mode" data-i="${i}"`)}
          ${t.escales.map((s, j) => `<div class="ed-escale"><div class="ed-tete-escale"><span>Escale ${j + 1}</span>
              <button class="mini" data-ed="escale-haut" data-i="${i}" data-j="${j}" ${j === 0 ? 'disabled' : ''} aria-label="Monter l'escale">${ico('fleche_haut')}</button>
              <button class="mini" data-ed="escale-bas" data-i="${i}" data-j="${j}" ${j === ne - 1 ? 'disabled' : ''} aria-label="Descendre l'escale">${ico('fleche_bas')}</button>
              <button class="mini" data-ed="suppr-escale" data-i="${i}" data-j="${j}" aria-label="Retirer l'escale">${ico('x')}</button></div>
            ${champVille(`s:${i}:${j}`, s.ville, 'Ville d’escale')}
            <div class="opts"><input type="text" placeholder="Durée (ex. 2 h)" value="${esc(s.duree)}" data-duree="${i}:${j}" aria-label="Durée de l'escale"><label class="case"><input type="checkbox" ${s.compte ? 'checked' : ''} data-compte="${i}:${j}">Ville visitée</label></div>
            <div class="ed-label">Puis ${j === ne - 1 ? 'jusqu’à l’étape suivante' : 'jusqu’à l’escale ' + (j + 2)}</div>${puces(s.mode || t.mode, `data-ed="mode-escale" data-i="${i}" data-j="${j}"`)}</div>`).join('')}
          <button class="lien-ajout" data-ed="escale" data-i="${i}">${ico('plus')}Ajouter une escale</button></div>`;
      }
    });
    corps.innerHTML = `
      <label class="champ"><span>Titre</span><input type="text" id="ed-titre" value="${esc(ed.titre)}" placeholder="Automatique si vide" maxlength="80"></label>
      <div class="champ"><span>Statut</span><div class="segment"><button data-ed="statut" data-v="fait" class="${ed.statut === 'fait' ? 'on' : ''}">Réalisé</button><button data-ed="statut" data-v="prevu" class="${ed.statut === 'prevu' ? 'on' : ''}">Prévu</button></div></div>
      ${blocDates('voyage', ed.dates.prec, [{ id: 'ed-debut', label: 'Départ', txt: ed.dates.debut }, { id: 'ed-fin', label: 'Retour', txt: ed.dates.fin }])}
      <div class="champ"><span>Itinéraire</span></div>
      ${it}
      <div class="ajouts-etape">${htmlAjouts()}</div>
      <div class="erreur" id="ed-erreur" role="alert"></div>`;
  }
  // saisie dans l'éditeur
  let rechercheT = 0, rechercheN = 0;
  $('#f-corps').addEventListener('input', e => {
    if (!ed) return;
    const t = e.target;
    const er = $('#ed-erreur'); if (er) er.textContent = '';
    if (t.id === 'ed-titre') ed.titre = t.value;
    else if (t.id === 'ed-debut') {
      ed.dates.debut = t.value; ed.dates.prec = t.dataset.datePrec;
      const f = $('#ed-fin');
      if (e.isTrusted !== false && Od.lireSaisieDate(t.value, t.dataset.datePrec) && f && !f.value) { f.value = t.value; ed.dates.fin = t.value; }
    }
    else if (t.id === 'ed-fin') { ed.dates.fin = t.value; ed.dates.prec = t.dataset.datePrec; }
    else if (t.dataset.duree) { const [i, j] = t.dataset.duree.split(':'); ed.trajets[i].escales[j].duree = t.value; }
    else if (t.dataset.compte) { const [i, j] = t.dataset.compte.split(':'); ed.trajets[i].escales[j].compte = t.checked; }
    else if (t.closest('.ville-champ')) {
      const ch = t.closest('.ville-champ');
      ecrireChemin(ch.dataset.chemin, { texte: t.value });
      ch.classList.remove('ok'); ch.querySelector('.pays').textContent = '';
      clearTimeout(rechercheT);
      rechercheT = setTimeout(() => suggerer(ch, t.value), 120);
    }
  });
  $('#f-corps').addEventListener('change', e => { if (ed && e.target.dataset.compte) { const [i, j] = e.target.dataset.compte.split(':'); ed.trajets[i].escales[j].compte = e.target.checked; } });
  function ecrireChemin(ch, val) {
    const p = ch.split(':');
    if (p[0] === 'e') ed.etapes[+p[1]] = val; else ed.trajets[+p[1]].escales[+p[2]].ville = val;
  }
  /* Liste de propositions sous un champ ville : toujours entièrement visible (défilement interne) */
  function boite(ch, items, { entete = '', vide = '' } = {}) {
    fermerSuggestions();
    const box = document.createElement('div'); box.className = 'suggestions';
    if (entete) { const h = document.createElement('div'); h.className = 'entete-sugg'; h.textContent = entete; box.append(h); }
    if (!items.length && vide) { const d = document.createElement('div'); d.className = 'aucune'; d.textContent = vide; box.append(d); }
    items.forEach(v => {
      const b = document.createElement('button'); b.type = 'button';
      const g = document.createElement('span'); g.className = 'g';
      const n = document.createElement('b'); n.textContent = v.n;
      const det = document.createElement('small');
      det.textContent = [v.pres ? 'près de ' + v.pres : '', Od.habitants(v.pop)].filter(Boolean).join(' · ');
      g.append(n); if (det.textContent) g.append(det);
      const s = document.createElement('span'); s.className = 'pays-s'; s.textContent = Od.nomPays(v.cc);
      b.append(g, s);
      b.addEventListener('pointerdown', ev => ev.preventDefault());
      b.addEventListener('click', () => { choisirVille(ch, v); fermerSuggestions(); ch.querySelector('input').blur(); });
      box.append(b);
    });
    ch.append(box);
    // hauteur limitée à l'espace visible au-dessus du clavier
    const vv = window.visualViewport, bas = vv ? vv.height + vv.offsetTop : innerHeight;
    box.style.maxHeight = Math.max(150, bas - ch.getBoundingClientRect().bottom - 12) + 'px';
  }
  function choisirVille(ch, v) {
    (ch._choisir || (x => ecrireChemin(ch.dataset.chemin, x)))(v);
    ch.querySelector('input').value = v.n; ch.classList.add('ok'); ch.classList.remove('a-revoir');
    ch.querySelector('.pays').textContent = Od.nomPays(v.cc);
    const aj = document.querySelector('#f-corps .ajouts-etape');
    if (ed && aj) aj.innerHTML = htmlAjouts();
  }
  async function suggerer(ch, q, choisir) {
    const num = ++rechercheN;
    if (choisir) ch._choisir = choisir;
    if (Od.norm(q).length < 2) { fermerSuggestions(); if (!q) rapides(ch); return; }
    const res = await Od.chercherVilles(q);
    if (num !== rechercheN) return;
    boite(ch, res, { vide: 'Aucune ville trouvée. Essaie le nom local (ex. : Zaragoza) ou une ville proche.' });
  }
  /** Champ vide de l'éditeur de voyage : propose les villes déjà saisies dans ce voyage (retour, ville revisitée) */
  function rapides(ch) {
    if (!ed || !ch.dataset.chemin || ch.dataset.chemin === 'nv') return;
    const vues = new Map();
    ed.etapes.forEach(e => { if (villeOk(e)) vues.set(Od.cleVille(e), e); });
    ed.trajets.forEach(t => t.escales.forEach(s => { if (villeOk(s.ville)) vues.set(Od.cleVille(s.ville), s.ville); }));
    if (vues.size) boite(ch, [...vues.values()], { entete: 'Villes déjà dans ce voyage' });
  }
  function fermerSuggestions() { document.querySelectorAll('.suggestions').forEach(s => s.remove()); }
  const corpsF = $('#f-corps');
  corpsF.addEventListener('focusin', e => {
    const ch = e.target.closest && e.target.closest('.ville-champ'); if (!ch) return;
    // remonte le champ en haut de la feuille pour laisser la place aux propositions au-dessus du clavier
    const monter = () => { const top = ch.getBoundingClientRect().top - corpsF.getBoundingClientRect().top + corpsF.scrollTop - 10; corpsF.scrollTo({ top, behavior: 'smooth' }); };
    monter(); setTimeout(monter, 350);
    if (!e.target.value) setTimeout(() => { if (document.activeElement === e.target && !e.target.value) rapides(ch); }, 380);
  });
  corpsF.addEventListener('focusout', e => {
    const ch = e.target.closest && e.target.closest('.ville-champ');
    setTimeout(() => { if (!document.activeElement?.closest?.('.ville-champ')) fermerSuggestions(); }, 150);
    // nom tapé en entier sans toucher la liste : on prend la ville correspondante
    if (ch && !ch.classList.contains('ok') && e.target.value.trim()) {
      Od.villeExacte(e.target.value).then(v => {
        if (!v || ch.classList.contains('ok') || !ch.isConnected) return;
        choisirVille(ch, v);
        const act = document.activeElement, ch2 = act && act.closest && act.closest('.ville-champ');
        if (ch2 && !act.value) rapides(ch2); // met à jour la liste des villes du voyage
      });
    }
  });
  $('#f-corps').addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (!b || !ed) return;
    const a = b.dataset.ed, i = +b.dataset.i;
    if (a === 'statut') ed.statut = b.dataset.v;
    else if (a === 'mode') ed.trajets[i].mode = b.dataset.m;
    else if (a === 'escale') { const tr = ed.trajets[i], der = tr.escales[tr.escales.length - 1]; tr.escales.push({ ville: null, duree: '', compte: false, mode: (der && der.mode) || tr.mode }); }
    else if (a === 'mode-escale') ed.trajets[i].escales[+b.dataset.j].mode = b.dataset.m;
    else if (a === 'escale-haut' || a === 'escale-bas') {
      const es = ed.trajets[i].escales, j = +b.dataset.j, k = a === 'escale-haut' ? j - 1 : j + 1;
      if (k >= 0 && k < es.length) [es[j], es[k]] = [es[k], es[j]];
    }
    else if (a === 'suppr-escale') ed.trajets[i].escales.splice(+b.dataset.j, 1);
    else if (a === 'retour') { ed.etapes.push({ ...ed.etapes[0] }); ed.trajets.push({ mode: ed.trajets[0]?.mode || 'avion', escales: [] }); }
    else if (a === 'etape') { ed.etapes.push(null); ed.trajets.push({ mode: ed.trajets[ed.trajets.length - 1]?.mode || 'avion', escales: [] }); }
    else if (a === 'suppr-etape') { ed.etapes.splice(i, 1); ed.trajets.splice(Math.min(i, ed.trajets.length - 1), 1); }
    const y = $('#f-corps').scrollTop;
    rendreEditeur(); $('#f-corps').scrollTop = y;
    if (a === 'escale' || a === 'etape') { const l = [...document.querySelectorAll('#f-corps .ville-champ:not(.ok) input')].pop(); l && l.focus(); }
  });
  function titreAuto(v) {
    const dep = v.etapes[0].n;
    const autres = [...new Set(v.etapes.slice(1).map(e => e.n))].filter(n => n !== dep);
    if (!autres.length) return dep;
    return autres.length > 3 ? autres.slice(0, 3).join(', ') + '…' : autres.join(', ');
  }
  async function enregistrer() {
    const err = m => { $('#ed-erreur').textContent = m; $('#ed-erreur').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    document.querySelectorAll('#f-corps .a-revoir').forEach(x => x.classList.remove('a-revoir'));
    const marquer = chemin => { const c = document.querySelector(`#f-corps [data-chemin="${chemin}"]`); if (c) { c.classList.add('a-revoir'); c.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
    const nomEtape = i => (i === 0 ? 'Départ' : i === ed.etapes.length - 1 ? 'Arrivée' : `Étape ${i + 1}`);
    // noms tapés en entier sans toucher la liste : on retrouve la ville
    for (let i = 0; i < ed.etapes.length; i++) {
      const e = ed.etapes[i];
      if (!villeOk(e) && e && e.texte) { const v = await Od.villeExacte(e.texte); if (v) ed.etapes[i] = v; }
    }
    for (const t of ed.trajets) for (const s of t.escales) {
      if (!villeOk(s.ville) && s.ville && s.ville.texte) { const v = await Od.villeExacte(s.ville.texte); if (v) s.ville = v; }
    }
    for (let i = 0; i < ed.etapes.length; i++) {
      const e = ed.etapes[i];
      if (!villeOk(e)) { rendreEditeur(); marquer('e:' + i); return err(e && e.texte ? `${nomEtape(i)} : « ${e.texte} » n’est pas reconnu. Choisis la ville dans la liste qui s’affiche quand tu tapes.` : `${nomEtape(i)} : indique la ville.`); }
    }
    for (let i = 0; i < ed.trajets.length; i++) for (let j = 0; j < ed.trajets[i].escales.length; j++) {
      const s = ed.trajets[i].escales[j];
      if (!villeOk(s.ville)) { rendreEditeur(); marquer(`s:${i}:${j}`); return err(s.ville && s.ville.texte ? `Escale : « ${s.ville.texte} » n’est pas reconnue. Choisis-la dans la liste, ou retire l’escale.` : 'Une escale n’a pas de ville : indique-la ou retire l’escale.'); }
    }
    for (let i = 1; i < ed.etapes.length; i++) {
      if (Od.cleVille(ed.etapes[i]) === Od.cleVille(ed.etapes[i - 1])) { rendreEditeur(); marquer('e:' + i); return err(`${nomEtape(i - 1)} et ${nomEtape(i).toLowerCase()} sont la même ville (${ed.etapes[i].n}). Un aller-retour se note : départ → destination → retour au départ. Retire l’une des deux.`); }
    }
    for (let i = 0; i < ed.trajets.length; i++) {
      const pts = [ed.etapes[i], ...ed.trajets[i].escales.map(s => s.ville), ed.etapes[i + 1]];
      for (let j = 1; j < pts.length; j++) if (Od.cleVille(pts[j]) === Od.cleVille(pts[j - 1])) {
        rendreEditeur(); marquer(`s:${i}:${Math.min(j - 1, ed.trajets[i].escales.length - 1)}`);
        return err(`${pts[j].n} apparaît deux fois de suite (escale et étape). Retire l’escale en trop.`);
      }
    }
    rendreEditeur();
    const P = ed.dates.prec, FMT = PH_DATE[P];
    const debut = Od.lireSaisieDate(ed.dates.debut, P), fin = Od.lireSaisieDate(ed.dates.fin, P);
    if (debut === '') return err('Indique au moins la date de départ. Pour un voyage ancien, choisis « Mois » ou « Année ».');
    if (debut === null) return err(`Date de départ incomplète ou impossible (format ${FMT}).`);
    if (fin === null) return err(`Date de retour incomplète ou impossible (format ${FMT}).`);
    if (fin && Od.finPeriode(fin) < Od.debutPeriode(debut)) return err('La date de retour est avant la date de départ.');
    const net = c => ({ n: c.n, cc: c.cc, lat: c.lat, lon: c.lon });
    const v = {
      id: edOrig ? edOrig.id : Od.id(), statut: ed.statut, debut, fin: fin || debut,
      etapes: ed.etapes.map(net),
      trajets: ed.trajets.map(t => ({ mode: t.mode, escales: t.escales.map(s => ({ ville: net(s.ville), duree: (s.duree || '').trim(), compte: !!s.compte, mode: s.mode || t.mode })) }))
    };
    v.titre = ed.titre.trim() || titreAuto(v);
    if (edOrig && edOrig.demo) v.demo = true;
    voyages = edOrig ? voyages.map(x => (x.id === v.id ? v : x)) : [...voyages, v];
    sauver(); ed = null; tout();
    detailVoyage(v.id);
    toast(edOrig ? 'Voyage modifié' : 'Voyage ajouté');
  }

  /* ---------- Écrans « bientôt » ---------- */
  const BIENTOT = {
    coffre: ['coffre', 'Coffre-fort', 'Passeports, assurances, permis : chiffrés sur ton téléphone, avec alertes d’expiration. Il arrive à l’étape 3.']
  };
  document.querySelectorAll('[data-bientot]').forEach(z => { const [i, t, p] = BIENTOT[z.dataset.bientot]; z.innerHTML = `${ico(i)}<h3>${t}</h3><p>${p}</p>`; });

  /* ---------- Tout redessiner ---------- */
  function tout() { majCarte(); if (onglet === 'voyages') listeVoyages(); }

  /* ---------- Bouton retour Android ---------- */
  function retour() {
    if (ouverte()) { if (ed && edOrig) detailVoyage(edOrig.id); else { ed = null; fermer(); } return true; }
    if (onglet !== 'carte') { aller('carte'); return true; }
    return false;
  }
  const Cap = window.Capacitor;
  if (Od.natif()) {
    const App = Od.plugin('App');
    App.addListener('backButton', () => { if (!retour()) App.exitApp(); });
  }

  /* ---------- API pour les autres modules ---------- */
  Od.ui = { blocDates, ouvrir, fermer, toast, aller, detailVoyage, fichePays, ficheVille, suggerer, fermerSuggestions, champVille, voyages: () => voyages, ouverte };

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    ciel(); addEventListener('resize', ciel);
    nav(); boutonsCarte();
    const [v, r] = await Promise.all([Od.lire('voyages', []), Od.lire('reglages', null), Od.chargerNomsPays()]);
    voyages = Array.isArray(v) ? v : [];
    if (r) reglages = { ...reglages, ...r, filtres: { annee: '', statut: '', modes: [], ...(r.filtres || {}) } };
    await Od.Carte.init($('#carte'), { pays: fichePays, ville: ficheVille });
    Od.Carte.setVue(reglages.vue); majBoutonVue();
    majCarte();
    Od.Carte.recentrer(true);
    setTimeout(() => Od.chargerVilles(), 1500); // prépare la recherche de villes
  }
  demarrer().catch(e => { console.error(e); toast('Erreur au démarrage : ' + e.message); });

  if ('serviceWorker' in navigator && !(Cap && Cap.isNativePlatform && Cap.isNativePlatform()) && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
