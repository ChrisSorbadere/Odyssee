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
  const ONGLETS = [['carte', 'Carte'], ['voyages', 'Voyages'], ['stats', 'Stats'], ['notes', 'Notes'], ['liens', 'Liens']];
  function nav() {
    $('#nav').innerHTML = ONGLETS.map(([id, nom]) => `<button data-onglet="${id}" class="${id === onglet ? 'on' : ''}" ${id === onglet ? 'aria-current="page"' : ''}>${ico(id)}<span>${nom}</span></button>`).join('');
  }
  function aller(id) {
    onglet = id;
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'e-' + id));
    nav();
    if (id === 'carte') Od.Carte.taille();
    if (id === 'voyages') listeVoyages();
    if (id === 'stats' && Od.Stats) Od.Stats.afficher();
    if (id === 'notes' && Od.Notes) Od.Notes.liste();
    if (id === 'liens' && Od.Liens) Od.Liens.liste();
  }
  $('#nav').addEventListener('click', e => { const b = e.target.closest('[data-onglet]'); if (b) aller(b.dataset.onglet); });

  /* ---------- Toast (avec bouton facultatif) ---------- */
  let tt = 0;
  function toast(m, action = '', clic = null, duree = clic ? 8000 : 2600) {
    const t = $('#toast'); t.textContent = m; clearTimeout(tt);
    if (clic) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { t.classList.remove('vu'); clic(); }; t.append(b); }
    t.classList.toggle('actif', !!clic); t.classList.add('vu'); tt = setTimeout(() => t.classList.remove('vu', 'actif'), duree);
  }
  /** Suppression : 8 secondes pour revenir en arrière */
  const annulable = (m, refaire) => toast(m, 'Annuler', refaire);

  /* ---------- Question (rend true ou false) ---------- */
  let repondre = null;
  function confirmer(texte, oui, non = 'Annuler', danger = false) {
    if (repondre) repondre(false);
    const d = $('#dialogue');
    d.innerHTML = `<div class="dialogue-boite" role="alertdialog" aria-modal="true"><p>${esc(texte)}</p>${danger ? `<button class="bouton plein" data-rep="">${esc(non)}</button><button class="bouton danger" data-rep="1">${esc(oui)}</button>` : `<button class="bouton plein" data-rep="1">${esc(oui)}</button><button class="bouton ligne" data-rep="">${esc(non)}</button>`}</div>`;
    d.hidden = false;
    return new Promise(ok => { repondre = v => { repondre = null; d.hidden = true; d.innerHTML = ''; ok(v); }; });
  }
  $('#dialogue').addEventListener('click', e => { const b = e.target.closest('[data-rep]'); if (b && repondre) repondre(!!b.dataset.rep); });

  /* ---------- Feuille ----------
     garde : une saisie est en cours, on demande avant de la perdre ; retour : écran précédent (bouton Retour) */
  let surFermeture = null, garde = false, modifie = false, precedent = null;
  function ouvrir({ titre, corps, pied = '', pleine = false, page = false, fermeture = null, garde: g = false, dejaModifie = false, retour: prec = null }) {
    $('#f-titre').textContent = titre;
    $('#f-corps').innerHTML = corps;
    $('#f-corps').scrollTop = 0;
    const p = $('#f-pied'); p.innerHTML = pied; p.hidden = !pied;
    const f = $('#feuille');
    f.classList.toggle('pleine', pleine); f.classList.toggle('page', page);
    f.classList.add('ouvert'); $('#voile').classList.add('ouvert');
    surFermeture = fermeture; garde = g; modifie = dejaModifie; precedent = prec;
  }
  function nettoyer() { const f = surFermeture; surFermeture = null; garde = modifie = false; if (f) f(); }
  function fermer() {
    if (Od.Valise) Od.Valise.filtre = null;
    if (Od.Alarme) Od.Alarme.fermeture();
    $('#feuille').classList.remove('ouvert'); $('#voile').classList.remove('ouvert');
    precedent = null; nettoyer();
  }
  const ouverte = () => $('#feuille').classList.contains('ouvert');
  async function quitter(suite) {
    if (garde && modifie && !await confirmer('Ta saisie n’est pas enregistrée.', 'Abandonner la saisie', 'Continuer la saisie', true)) return;
    nettoyer(); suite();
  }
  ['input', 'change'].forEach(t => $('#f-corps').addEventListener(t, () => { modifie = true; }));
  $('#f-corps').addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('[data-cal]')) modifie = true; });
  $('#voile').addEventListener('click', () => quitter(fermer));
  $('#f-fermer').innerHTML = ico('x');
  $('#f-fermer').addEventListener('click', () => quitter(fermer));

  /* ---------- Enregistrement : true seulement si c'est réellement écrit ---------- */
  const sauver = () => Od.ecrire('voyages', voyages);
  const sauverReglages = () => Od.ecrire('reglages', reglages);
  Od.surEchec = () => {
    if (Od.panne) return;
    const b = $('#non-enregistre');
    b.innerHTML = `${ico('alerte')}<span>Pas enregistré : la mémoire du téléphone est peut-être pleine. Libère de la place, puis réessaie sans fermer l’appli.</span><b>Réessayer</b>`;
    b.hidden = false;
    b.onclick = async () => { if (await Od.reessayer()) { b.hidden = true; toast('Tout est enregistré'); } else toast('Toujours impossible d’enregistrer'); };
  };
  function ecranPanne() {
    const z = $('#panne'); z.hidden = false;
    z.innerHTML = `${ico('alerte')}<h2>Tes données ne se lisent pas</h2><p>Rien n’a été effacé, et l’appli n’enregistre rien tant que ce n’est pas réglé. Ferme l’appli et rouvre-la, ou redémarre le téléphone.</p>
      <button class="bouton plein" id="pa-re">Réessayer</button><button class="bouton ligne" id="pa-sv">Restaurer une sauvegarde</button>`;
    $('#pa-re').onclick = () => location.reload();
    $('#pa-sv').onclick = () => { z.hidden = true; Od.Reglages.restaurer(); };
  }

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
    $('#sous-titre').textContent = voyages.length ? `${b.pays.size} pays, ${b.villes.size} ${b.villes.size > 1 ? 'villes' : 'ville'}, ${Od.nombre(b.km)} km` : '';
    Od.Carte.donnees(filtrer(voyages), reglages.filtres.modes);
    $('#b-filtre').innerHTML = ico('filtre') + (filtreActif() ? '<span class="pastille"></span>' : '');
    infoCarte();
    if (Od.Reglages) Od.Reglages.rappel();
    if (onglet === 'carte') Od.Carte.taille();
  }
  /** Mode voyage : la prochaine réservation, avec son billet et son adresse à portée de pouce */
  function carteResa(v) {
    const c = Od.enCours(v), r = Od.prochaineResa(v);
    const quand = c ? `jour ${c.jour} sur ${c.total}` : `départ ${Od.dans(v.debut)}`;
    if (!r) return c ? `<button class="carte-info" data-voyage="${v.id}"><div class="ic">${ico('voyages')}</div><div><div class="k">En voyage, ${quand}</div><div class="v">${esc(v.titre)}</div><div class="d">${esc(Od.periode(v))}</div></div></button>` : '';
    const date = r.date ? new Date(r.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const actions = [(r.photos || []).length ? `<button class="bouton plein" data-billet="${r.id}" data-v="${v.id}">${ico('billet')}Billet</button>` : '',
      r.adresse ? `<a class="bouton ligne" href="${esc(Od.lienMaps(r.adresse))}" data-externe>${ico('autre')}Adresse</a>` : '',
      `<button class="bouton ligne" data-resa="${r.id}" data-v="${v.id}">Détails</button>`].filter(Boolean);
    return `<div class="carte-resa"><button class="cr-tete" data-voyage="${v.id}"><span class="k"><span>${esc(v.titre)}, ${quand}</span><span>${esc(Od.jourRelatif(r.date))}</span></span>
      <span class="v">${esc(r.titre || Od.Prepa.nomType(r.type))}</span><span class="d">${r.heure ? `<b>${esc(r.heure)}</b>, ` : ''}${esc(date)}</span></button><div class="cr-actions">${actions.join('')}</div></div>`;
  }
  function infoCarte() {
    const z = $('#info-carte');
    if (!voyages.length) {
      z.innerHTML = `<div class="carte-info" style="flex-direction:column;align-items:stretch;text-align:center">
        <div class="v">Ton globe attend son premier voyage</div>
        <div class="vide-actions"><button class="bouton plein" style="flex:1" data-act="nouveau">${ico('plus')}Ajouter</button><button class="bouton ligne" style="flex:1" data-act="exemple">Voir un exemple</button></div></div>`;
      return;
    }
    const auj = Od.auj();
    const prochain = voyages.filter(v => v.statut === 'prevu' && Od.finPeriode(v.fin || v.debut) >= auj).sort((a, b) => a.debut.localeCompare(b.debut))[0];
    if (prochain) {
      const proche = Od.enCours(prochain) || (Od.precision(prochain.debut) === 'jour' && Od.ecartJours(auj, prochain.debut) <= 2);
      const h = proche ? carteResa(prochain) : '';
      if (h) { z.innerHTML = h; return; }
      const dest = prochain.etapes[prochain.etapes.length - 1].n === prochain.etapes[0].n && prochain.etapes.length > 2 ? prochain.etapes[1] : prochain.etapes[prochain.etapes.length - 1];
      z.innerHTML = `<button class="carte-info" data-voyage="${prochain.id}"><div class="ic">${ico(prochain.trajets[0]?.mode || 'avion')}</div><div><div class="k">Prochain départ</div><div class="v">${esc(prochain.titre || dest.n)}</div><div class="d">${prochain.debut ? `${esc(Od.date(prochain.debut))} · ${esc(Od.dans(prochain.debut))}` : 'dates à préciser'}</div></div>${prochain.valise && prochain.valise.length ? `<div class="r">${ico('valise')}<br><span class="num">${prochain.valise.filter(x => x.ok).length}/${prochain.valise.length}</span></div>` : ''}</button>`;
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
      else if (act === 'exemple') { voyages = [...voyages, ...Od.exemple()]; sauver(); tout(); Od.Carte.recentrer(); toast('Exemple ajouté, à effacer depuis Voyages'); }
      else if (act === 'maj') Od.Maj && Od.Maj.verifier(a);
      else if (act === 'reglages') Od.Reglages && Od.Reglages.ouvrir();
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
    $('#e-carte').classList.toggle('vue-atlas', !g);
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
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">${Od.enCours(v) ? '<span class="etiquette pleine">en voyage</span>' : v.statut === 'prevu' ? '<span class="etiquette">prévu</span>' : ''}<div class="modes">${modes.map(m => ico(m)).join('')}</div></div></button>`;
  }
  let recherche = '';
  /** Titre, villes, pays, année : tous les mots tapés doivent s'y trouver */
  function trouves() {
    const mots = Od.norm(recherche).split(' ').filter(Boolean);
    if (!mots.length) return voyages;
    return voyages.filter(v => { const t = Od.norm([v.titre, ...Od.villesVoyage(v).flatMap(c => [c.n, Od.nomPays(c.cc)]), ...v.trajets.flatMap(x => (x.escales || []).map(e => e.ville.n)), Od.periode(v)].join(' ')); return mots.every(m => t.includes(m)); });
  }
  function resultats() {
    const l = trouves();
    const avenir = l.filter(v => v.statut === 'prevu').sort((a, c) => a.debut.localeCompare(c.debut));
    const faits = l.filter(v => v.statut === 'fait').sort((a, c) => c.debut.localeCompare(a.debut));
    const parAn = {};
    faits.forEach(v => (parAn[Od.annee(v) || '—'] = parAn[Od.annee(v) || '—'] || []).push(v));
    if (!l.length) return '<p class="ligne-info" style="margin-top:20px">Aucun voyage ne correspond.</p>';
    return `${avenir.length ? `<div class="section-titre">À venir</div>${avenir.map(ligneVoyage).join('')}` : ''}
      ${Object.keys(parAn).sort().reverse().map(a => `<div class="section-titre">${esc(a)}</div>${parAn[a].map(ligneVoyage).join('')}`).join('')}`;
  }
  $('#liste-voyages').addEventListener('input', e => { if (e.target.id === 'v-q') { recherche = e.target.value; $('#v-res').innerHTML = resultats(); } });
  function listeVoyages() {
    const b = Od.bilan(voyages);
    const z = $('#liste-voyages');
    if (!voyages.length) {
      z.innerHTML = `<div class="bientot" style="padding-top:60px">${ico('voyages')}<h3>Aucun voyage</h3><p>Ajoute ton premier voyage, ou regarde un exemple pour découvrir l'appli.</p>
        <div class="vide-actions"><button class="bouton plein" data-act="nouveau">${ico('plus')}Ajouter</button><button class="bouton ligne" data-act="exemple">Voir un exemple</button></div></div>
        <div class="pied"><button class="bouton ligne" data-act="reglages" style="margin-bottom:10px">${ico('roue')}Réglages et sauvegarde</button><br><button class="bouton ligne" data-act="maj" style="margin-bottom:14px">${ico('etoile')}Rechercher une mise à jour</button><br>Odyssée v${Od.VERSION}</div>`;
      return;
    }
    const maxKm = Math.max(1, ...Object.values(b.kmMode));
    const barres = Od.MODES.filter(m => b.kmMode[m]).sort((x, y) => b.kmMode[y] - b.kmMode[x]).map(m =>
      `<div class="l"><span style="color:${Od.COUL_NUIT[m]}">${ico(m)}</span><span>${Od.NOM_MODE[m]}</span><div class="j"><i style="width:${(b.kmMode[m] / maxKm * 100).toFixed(1)}%;background:${Od.COUL_NUIT[m]}"></i></div><span class="km num">${Od.nombre(b.kmMode[m])} km</span></div>`).join('');
    z.innerHTML = `
      ${voyages.some(v => v.demo) ? `<div class="bandeau">Voyages d'exemple affichés<button class="bouton ligne" data-act="effacer-exemple">Effacer</button></div>` : ''}
      ${voyages.length > 5 ? `<input type="search" class="saisie" id="v-q" placeholder="Rechercher une ville, un pays, une année" aria-label="Rechercher un voyage" value="${esc(recherche)}" style="margin-bottom:12px">` : ''}
      <div class="grille-stats num">
        <div><b>${b.pays.size}</b><span>pays</span></div><div><b>${b.villes.size}</b><span>villes</span></div><div><b>${b.pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</b><span>du monde</span></div>
        <div><b>${Od.nombre(b.km)}</b><span>km</span></div><div><b>${b.trajets}</b><span>trajets</span></div><div><b>${b.voyages}</b><span>voyages</span></div>
      </div>
      ${barres ? `<div class="barres">${barres}</div>` : ''}
      <div id="v-res">${resultats()}</div>
      <div class="pied"><button class="bouton ligne" data-act="reglages" style="margin-bottom:10px">${ico('roue')}Réglages et sauvegarde</button><br><button class="bouton ligne" data-act="maj" style="margin-bottom:14px">${ico('etoile')}Rechercher une mise à jour</button><br>Odyssée v${Od.VERSION}<br>Cartes : Natural Earth · Villes : GeoNames (CC BY 4.0)<br>Polices Jost et Fraunces (OFL) · Icônes Lucide (ISC)</div>`;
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
    ed = null;
    const c = Od.enCours(v), prevu = v.statut === 'prevu';
    const etat = c ? `En voyage, jour ${c.jour} sur ${c.total}` : prevu ? 'Prévu' : 'Réalisé';
    const S = {
      billets: ['Billets', Od.Prepa.sectionReservations(v)],
      itineraire: ['Itinéraire', `<div class="section-titre">Itinéraire · <span class="num">${Od.nombre(Od.kmVoyage(v))} km</span></div>${itineraire(v)}`],
      avant: ['Avant de partir', Od.Avant.section(v)],
      valise: [`Valise${v.valise && v.valise.length ? ` <span class="num">${v.valise.filter(x => x.ok).length}/${v.valise.length}</span>` : ''}`, Od.Valise.section(v)],
      budget: ['Budget', Od.Prepa.sectionBudget(v)],
      notes: ['Notes', Od.Notes.section({ type: 'voyage', voyageId: v.id })]
    };
    // en voyage et avant : les billets d'abord ; ensuite, ce sont les souvenirs
    const ordre = (c ? ['billets', 'itineraire', 'valise', 'budget', 'notes'] : prevu ? ['billets', 'itineraire', 'avant', 'valise', 'budget', 'notes'] : ['itineraire', 'notes', 'billets', 'budget', 'valise']).filter(k => S[k][1]);
    ouvrir({
      titre: v.titre, page: true,
      corps: `<div class="ligne-info f-dates">${esc(Od.periode(v))}<br>${etat}${v.demo ? ' · exemple' : ''}</div>
        <div class="raccourcis" role="group" aria-label="Aller à">${ordre.map(k => `<button data-aller="${k}">${S[k][0]}</button>`).join('')}</div>
        ${ordre.map(k => `<section data-s="${k}">${S[k][1]}</section>`).join('')}`,
      pied: `<button class="bouton ligne" id="d-voir">${ico('carte')}Carte</button><button class="bouton ligne" id="d-modif">${ico('crayon')}Modifier</button><button class="bouton danger" id="d-suppr" aria-label="Supprimer">${ico('poubelle')}</button>`
    });
    $('#d-voir').onclick = () => { fermer(); aller('carte'); setTimeout(() => Od.Carte.cibler(v), 60); };
    $('#d-modif').onclick = () => editeur(v);
    $('#d-suppr').onclick = () => {
      $('#f-pied').innerHTML = `<button class="bouton ligne" id="d-non">Annuler</button><button class="bouton danger" id="d-oui">Supprimer ce voyage</button>`;
      $('#d-non').onclick = () => detailVoyage(id);
      $('#d-oui').onclick = () => {
        const k = voyages.findIndex(x => x.id === id);
        if (Od.Alarme) Od.Alarme.annuler(v);
        voyages = voyages.filter(x => x.id !== id); sauver(); fermer(); tout();
        // les photos des billets sont effacées au prochain démarrage (menage), donc « Annuler » rend tout
        annulable('Voyage supprimé', () => { voyages.splice(k, 0, v); sauver(); tout(); if (Od.Alarme) Od.Alarme.planifier(v); toast('Voyage rétabli'); });
      };
    };
  }
  $('#f-corps').addEventListener('click', e => {
    const b = e.target.closest('[data-aller]'); if (!b) return;
    const c = $('#f-corps'), x = c.querySelector(`[data-s="${b.dataset.aller}"]`), h = c.querySelector('.raccourcis').offsetHeight;
    c.scrollTop += x.getBoundingClientRect().top - c.getBoundingClientRect().top - h + 8;
  });

  /* ---------- Fiches pays / ville ---------- */
  function fichePays(cc, nom) {
    const b = Od.bilan(voyages);
    const vs = voyages.filter(v => Od.villesVoyage(v).some(c => c.cc === cc) || v.trajets.some(t => (t.escales || []).some(e => e.ville.cc === cc)));
    const villes = [...b.villes.values()].filter(c => c.cc === cc);
    const vu = vs.some(v => v.statut === 'fait' && Od.villesVoyage(v).some(c => c.cc === cc)), prev = vs.some(v => v.statut === 'prevu' && Od.villesVoyage(v).some(c => c.cc === cc));
    const statut = vu ? ['Visité', '#7fd6c2'] : prev ? ['Prévu', '#f4c46b'] : ['Pas encore visité', '#97a0c8'];
    ouvrir({
      titre: Od.nomPays(cc) || nom,
      corps: `<div class="statut"><i style="background:${statut[1]}"></i>${statut[0]}</div>
        ${villes.length ? `<div class="section-titre" style="margin-top:8px">Villes visitées</div><div class="liste-simple">${villes.map(c => `<span class="puce">${esc(c.n)}</span>`).join('')}</div>` : ''}
        ${vs.length ? `<div class="section-titre">Voyages</div>${vs.map(ligneVoyage).join('')}` : '<p class="ligne-info">Aucun voyage enregistré dans ce pays.</p>'}
        ${Od.Pays ? Od.Pays.bloc(cc) : ''}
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

  /* ---------- Éditeur de voyage (liste simple de villes) ----------
     Un voyage se saisit comme une suite de villes dans l'ordre. Entre deux villes : le transport.
     Une ville peut être marquée « escale » (simple passage) ; les escales peuvent être visitées ou non.
     À l'enregistrement, la liste est convertie en étapes / trajets / escales. */
  let ed = null, edOrig = null;
  const villeOk = v => v && typeof v.lat === 'number';
  function versPoints(v) {
    const pts = [];
    v.etapes.forEach((e, i) => {
      const t = v.trajets[i];
      pts.push({ ville: e, escale: false, visite: true, duree: '', mode: t ? t.mode : 'avion' });
      if (t) (t.escales || []).forEach(s => pts.push({ ville: s.ville, escale: true, visite: !!s.compte, duree: s.duree || '', mode: s.mode || t.mode }));
    });
    return pts;
  }
  function depuisPoints(pts) {
    const etapes = [], trajets = [];
    pts.forEach((p, k) => {
      const derniere = k === pts.length - 1;
      if (!p.escale || k === 0 || derniere) { etapes.push(p.ville); if (!derniere) trajets.push({ mode: p.mode, escales: [] }); }
      else trajets[trajets.length - 1].escales.push({ ville: p.ville, duree: (p.duree || '').trim(), compte: !!p.visite, mode: p.mode });
    });
    return { etapes, trajets };
  }
  const nouveauPoint = mode => ({ ville: null, escale: false, visite: true, duree: '', mode: mode || 'avion' });
  function editeur(v) {
    edOrig = v;
    const base = v ? JSON.parse(JSON.stringify(v)) : { titre: '', statut: 'fait', debut: '', fin: '' };
    const prec = Od.precision(base.debut) || 'jour';
    // titre automatique : il suit les villes, on ne le fige donc pas dans le champ
    ed = { titre: v && v.titre === titreAuto(v) ? '' : base.titre, statut: base.statut, points: v ? versPoints(base) : [nouveauPoint(), nouveauPoint()],
      dates: { prec, debut: Od.saisieDepuisIso(base.debut, prec), fin: Od.saisieDepuisIso(base.fin, prec) } };
    ouvrir({ titre: v ? 'Modifier le voyage' : 'Nouveau voyage', corps: '', pleine: true, garde: true, retour: v ? () => detailVoyage(v.id) : null, pied: `<button class="bouton ligne" id="ed-annuler">Annuler</button><button class="bouton plein" id="ed-ok">Enregistrer</button>`, fermeture: () => { ed = null; } });
    rendreEditeur();
    $('#ed-annuler').onclick = () => { const o = edOrig; ed = null; o ? detailVoyage(o.id) : fermer(); };
    $('#ed-ok').onclick = enregistrer;
  }
  function champVille(chemin, val, ph) {
    const ok = villeOk(val);
    return `<div class="ville-champ ${ok ? 'ok' : ''}" data-chemin="${chemin}"><input type="text" autocomplete="off" spellcheck="false" placeholder="${ph}" value="${esc(ok ? val.n : (val && val.texte) || '')}" aria-label="${ph}"><span class="pays">${ok ? esc(Od.nomPays(val.cc)) : ''}</span></div>`;
  }
  function htmlAjouts() {
    const P = ed.points, n = P.length;
    const retour = villeOk(P[0].ville) && villeOk(P[n - 1].ville) && Od.cleVille(P[n - 1].ville) !== Od.cleVille(P[0].ville);
    return `<button class="lien-ajout" data-ed="ajout">${ico('plus')}Ajouter une ville</button>${retour ? `<button class="lien-ajout" data-ed="retour">${ico('voyages')}Retour à ${esc(P[0].ville.n)}</button>` : ''}`;
  }
  function rendreEditeur() {
    const P = ed.points, n = P.length;
    const modes = k => `<div class="seg-modes" role="group" aria-label="Transport">${Od.MODES.map(m => `<button class="mode-ic ${P[k].mode === m ? 'on' : ''}" style="--chip:${Od.COUL_NUIT[m]}" data-ed="mode" data-k="${k}" data-m="${m}" aria-label="${Od.NOM_MODE[m]}" title="${Od.NOM_MODE[m]}">${ico(m)}</button>`).join('')}<span class="mode-nom">${Od.NOM_MODE[P[k].mode]}</span></div>`;
    let it = '';
    P.forEach((p, k) => {
      const bout = k === 0 || k === n - 1;
      const ph = k === 0 ? 'Ville de départ' : k === n - 1 ? 'Ville d’arrivée' : 'Ville';
      it += `<div class="pt ${p.escale && !bout ? 'est-escale' : ''}"><span class="pt-num">${k + 1}</span>
        <div class="pt-corps">${champVille('p:' + k, p.ville, ph)}
          <div class="pt-outils">
            ${!bout ? `<label class="case"><input type="checkbox" data-escale="${k}" ${p.escale ? 'checked' : ''}>Escale</label>` : ''}
            ${!bout && p.escale ? `<label class="case"><input type="checkbox" data-visite="${k}" ${p.visite ? 'checked' : ''}>visitée</label><input type="text" class="duree" placeholder="durée" value="${esc(p.duree)}" data-duree="${k}" aria-label="Durée de l'escale">` : ''}
            <span class="pt-fleches">
              <button class="mini" data-ed="haut" data-k="${k}" ${k === 0 ? 'disabled' : ''} aria-label="Monter">${ico('fleche_haut')}</button>
              <button class="mini" data-ed="bas" data-k="${k}" ${k === n - 1 ? 'disabled' : ''} aria-label="Descendre">${ico('fleche_bas')}</button>
              <button class="mini" data-ed="suppr" data-k="${k}" ${n <= 2 ? 'disabled' : ''} aria-label="Retirer">${ico('x')}</button>
            </span>
          </div></div></div>`;
      if (k < n - 1) it += `<div class="pt-seg">${modes(k)}</div>`;
    });
    $('#f-corps').innerHTML = `
      <div class="champ"><span>Villes, dans l’ordre du voyage</span></div>
      ${it}
      <div class="ajouts-etape">${htmlAjouts()}</div>
      <label class="champ" style="margin-top:18px"><span>Titre</span><input type="text" id="ed-titre" value="${esc(ed.titre)}" placeholder="Automatique si vide" maxlength="80"></label>
      <div class="champ"><span>Statut <i id="ed-auto" style="font-style:normal;text-transform:none;letter-spacing:0">${ed.dates.debut ? '· déduit des dates' : ''}</i></span><div class="segment"><button data-ed="statut" data-v="fait" class="${ed.statut === 'fait' ? 'on' : ''}">Réalisé</button><button data-ed="statut" data-v="prevu" class="${ed.statut === 'prevu' ? 'on' : ''}">Prévu</button></div></div>
      ${blocDates('voyage', ed.dates.prec, [{ id: 'ed-debut', label: 'Départ (facultatif)', txt: ed.dates.debut }, { id: 'ed-fin', label: 'Retour', txt: ed.dates.fin }])}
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
    if (t.id === 'ed-debut' || t.id === 'ed-fin') statutDepuisDates();
    else if (t.dataset.duree) ed.points[+t.dataset.duree].duree = t.value;
    else if (t.closest('.ville-champ')) {
      const ch = t.closest('.ville-champ');
      ecrireChemin(ch.dataset.chemin, { texte: t.value });
      ch.classList.remove('ok'); ch.querySelector('.pays').textContent = '';
      clearTimeout(rechercheT);
      rechercheT = setTimeout(() => suggerer(ch, t.value), 120);
    }
  });
  $('#f-corps').addEventListener('change', e => {
    if (!ed) return;
    const t = e.target;
    if (t.dataset.escale) { const p = ed.points[+t.dataset.escale]; p.escale = t.checked; if (t.checked) p.visite = false; garderPosition(rendreEditeur); }
    else if (t.dataset.visite) ed.points[+t.dataset.visite].visite = t.checked;
  });
  /** met à jour Réalisé / Prévu dès que les dates sont lisibles */
  function statutDepuisDates() {
    const P = ed.dates.prec, d = Od.lireSaisieDate(ed.dates.debut, P), f = Od.lireSaisieDate(ed.dates.fin, P);
    const i = $('#ed-auto');
    if (!d) { if (i) i.textContent = ''; return; }
    ed.statut = Od.statutAuto(d, f || d, ed.statut);
    document.querySelectorAll('#f-corps [data-ed="statut"]').forEach(b => b.classList.toggle('on', b.dataset.v === ed.statut));
    if (i) i.textContent = '· déduit des dates';
  }
  function garderPosition(f) { const y = $('#f-corps').scrollTop; f(); $('#f-corps').scrollTop = y; }
  function ecrireChemin(ch, val) {
    const p = ch.split(':');
    if (p[0] === 'p' && ed && ed.points[+p[1]]) ed.points[+p[1]].ville = val;
  }
  /* Liste de propositions sous un champ ville : toujours entièrement visible (défilement interne) */
  function boite(ch, items, { entete = '', vide = '', ajout = '', tenir = false } = {}) {
    fermerSuggestions();
    const box = document.createElement('div'); box.className = 'suggestions'; if (tenir) box.dataset.tenir = '1';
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
    if (ajout) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sugg-ajout'; b.innerHTML = `${ico('autre')}<span class="g">Placer « ${esc(ajout)} » sur la carte</span>`;
      b.addEventListener('pointerdown', ev => ev.preventDefault());
      b.addEventListener('click', () => placer(ch, ajout)); box.append(b);
    }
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
  /* ---------- Lieu absent de la base : on touche la carte ---------- */
  let finPlacer = null;
  function placer(ch, nom) {
    fermerSuggestions(); document.activeElement && document.activeElement.blur();
    const chemin = ch.dataset.chemin, k = +chemin.split(':')[1], voisin = [...ed.points.slice(0, k)].reverse().concat(ed.points.slice(k + 1)).find(p => villeOk(p.ville));
    const avant = onglet; let point = null;
    $('#feuille').classList.add('cachee'); $('#voile').classList.remove('ouvert'); aller('carte'); document.body.classList.add('placement');
    const z = $('#placer'); z.hidden = false;
    const rendre = () => {
      z.innerHTML = `<p>${point ? `<b>${esc(nom)}</b>${point.pres ? `, près de ${esc(point.pres.n)} (${esc(Od.nomPays(point.pres.cc))})` : ''}` : `Zoome, puis touche l’endroit de <b>${esc(nom)}</b>.`}</p><div><button class="bouton ligne" id="pl-non">Annuler</button><button class="bouton plein" id="pl-ok" ${point && point.pres ? '' : 'disabled'}>Choisir</button></div>`;
      $('#pl-non').onclick = () => finPlacer(false); $('#pl-ok').onclick = () => finPlacer(true);
    };
    finPlacer = async ok => {
      finPlacer = null; Od.Carte.choisir(null); z.hidden = true; document.body.classList.remove('placement'); aller(avant);
      $('#feuille').classList.remove('cachee'); $('#voile').classList.add('ouvert');
      if (!ok || !ed) return;
      const l = { n: nom, cc: point.pres.cc, lat: +point.lat.toFixed(3), lon: +point.lon.toFixed(3), pop: 0, pres: point.pres.n, perso: true };
      await Od.ajouterLieu(l); ecrireChemin(chemin, l); modifie = true; garderPosition(rendreEditeur);
    };
    rendre(); setTimeout(() => { Od.Carte.taille(); if (voisin) Od.Carte.allerA(voisin.ville); }, 80);
    Od.Carte.choisir(async p => { point = p; rendre(); p.pres = await Od.villeProche(p); if (point === p) rendre(); });
  }
  async function suggerer(ch, q, choisir) {
    const num = ++rechercheN;
    if (choisir) ch._choisir = choisir;
    if (Od.norm(q).length < 2) { fermerSuggestions(); if (!q) rapides(ch); return; }
    const res = await Od.chercherVilles(q);
    if (num !== rechercheN) return;
    boite(ch, res, { vide: 'Aucune ville trouvée. Essaie le nom local (ex. : Zaragoza).', ajout: ed && ch.dataset.chemin.startsWith('p:') ? q.trim() : '' });
  }
  /** Champ vide de l'éditeur de voyage : propose les villes déjà saisies dans ce voyage (retour, ville revisitée) */
  function rapides(ch) {
    if (!ed || !ch.dataset.chemin || !ch.dataset.chemin.startsWith('p:')) return;
    const vues = new Map();
    ed.points.forEach(p => { if (villeOk(p.ville)) vues.set(Od.cleVille(p.ville), p.ville); });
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
    setTimeout(() => { if (!document.activeElement?.closest?.('.ville-champ') && !document.querySelector('.suggestions[data-tenir]')) fermerSuggestions(); }, 150);
    // nom tapé en entier sans toucher la liste : on prend la ville correspondante
    if (ch && !ch.classList.contains('ok') && e.target.value.trim()) {
      Od.villeExacte(e.target.value).then(v => {
        if (!v || ch.classList.contains('ok') || !ch.isConnected) return;
        if (v.choix) { ch.classList.add('a-revoir'); ch.querySelector('.pays').textContent = 'à préciser'; return; }
        choisirVille(ch, v);
        const act = document.activeElement, ch2 = act && act.closest && act.closest('.ville-champ');
        if (ch2 && !act.value) rapides(ch2); // met à jour la liste des villes du voyage
      });
    }
  });
  $('#f-corps').addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (!b || !ed) return;
    const a = b.dataset.ed, k = +b.dataset.k, P = ed.points;
    if (a === 'statut') {
      ed.statut = b.dataset.v;
      const d = Od.lireSaisieDate(ed.dates.debut, ed.dates.prec);
      if (d && Od.statutAuto(d, Od.lireSaisieDate(ed.dates.fin, ed.dates.prec) || d, ed.statut) !== ed.statut) {
        toast(ed.statut === 'fait' ? 'Les dates sont à venir : le voyage reste « prévu »' : 'Les dates sont passées : le voyage reste « réalisé »');
        statutDepuisDates(); return;
      }
    }
    else if (a === 'mode') P[k].mode = b.dataset.m;
    else if (a === 'ajout') { const m = P.length >= 2 ? P[P.length - 2].mode : 'avion'; P[P.length - 1].mode = m; P.push(nouveauPoint(m)); }
    else if (a === 'retour') { P[P.length - 1].mode = P[0].mode; P.push({ ...nouveauPoint(P[0].mode), ville: { ...P[0].ville } }); }
    else if (a === 'haut' || a === 'bas') { const j = a === 'haut' ? k - 1 : k + 1; if (j >= 0 && j < P.length) [P[k], P[j]] = [P[j], P[k]]; }
    else if (a === 'suppr' && P.length > 2) P.splice(k, 1);
    else return;
    garderPosition(rendreEditeur);
    if (a === 'ajout') { const l = $(`#f-corps [data-chemin="p:${P.length - 1}"] input`); l && l.focus(); }
  });
  function titreAuto(v) {
    const dep = v.etapes[0].n;
    const visitees = v.trajets.flatMap(t => (t.escales || []).filter(s => s.compte).map(s => s.ville.n));
    const autres = [...new Set([...v.etapes.slice(1).map(e => e.n), ...visitees])].filter(n => n !== dep);
    if (!autres.length) return dep;
    return autres.length > 3 ? autres.slice(0, 3).join(', ') + '…' : autres.join(', ');
  }
  /** Départ déplacé : propose de décaler d'autant l'alarme de valise et les réservations */
  async function decaler(orig, v) {
    if (Od.precision(orig.debut) !== 'jour' || Od.precision(v.debut) !== 'jour') return;
    const n = Od.ecartJours(orig.debut, v.debut); if (!n) return;
    const resas = (v.reservations || []).filter(x => x.date || x.dateFin), al = v.alarmeValise;
    if (!resas.length && !al) return;
    const quoi = [al ? 'l’alarme de valise' : '', resas.length ? `${resas.length} réservation${resas.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' et ');
    if (!await confirmer(`Le départ est ${n > 0 ? 'repoussé' : 'avancé'} de ${Math.abs(n)} jour${Math.abs(n) > 1 ? 's' : ''}. Décaler aussi ${quoi} ?`, 'Décaler aussi', 'Laisser les anciennes dates')) return;
    if (al) { v.alarmeValise = Od.ajouterJours(al.slice(0, 10), n) + al.slice(10); delete v.alarmeVue; }
    for (const x of resas) { if (x.date) x.date = Od.ajouterJours(x.date, n); if (x.dateFin) x.dateFin = Od.ajouterJours(x.dateFin, n); }
    for (const d of v.depenses || []) { const x = d.resaId && resas.find(y => y.id === d.resaId); if (x) d.date = x.date; }
    await sauver(); tout();
  }
  async function enregistrer() {
    clearTimeout(rechercheT); rechercheN++; // une recherche encore en route ne doit pas remplacer la liste « Laquelle ? »
    const err = m => { $('#ed-erreur').textContent = m; $('#ed-erreur').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    document.querySelectorAll('#f-corps .a-revoir').forEach(x => x.classList.remove('a-revoir'));
    // noms tapés sans toucher la liste : on retrouve la ville
    for (const p of ed.points) if (!villeOk(p.ville) && p.ville && p.ville.texte) { const v = await Od.villeExacte(p.ville.texte); if (v && v.choix) p.ville.choix = v.choix; else if (v) p.ville = v; }
    // lignes laissées vides : on les ignore (il en faut au moins deux remplies)
    const remplis = ed.points.filter(p => villeOk(p.ville) || (p.ville && p.ville.texte && p.ville.texte.trim()));
    if (remplis.length >= 2) ed.points = remplis;
    garderPosition(rendreEditeur);
    const k = ed.points.findIndex(p => !villeOk(p.ville));
    if (k >= 0) {
      const p = ed.points[k], c = $(`#f-corps [data-chemin="p:${k}"]`);
      if (c) { c.classList.add('a-revoir'); c.scrollIntoView({ block: 'center' }); }
      if (c && p.ville && p.ville.choix) { boite(c, p.ville.choix, { entete: 'Laquelle ?', tenir: true }); return err(`Ville ${k + 1} : plusieurs villes s’appellent « ${p.ville.texte} ». Touche la bonne.`); }
      return err(p.ville && p.ville.texte ? `Ville ${k + 1} : « ${p.ville.texte} » n’est pas reconnue. Touche la bonne ville dans la liste qui s’affiche quand tu tapes.` : `Ville ${k + 1} : indique la ville.`);
    }
    // même ville deux fois de suite : on garde une seule fois, sans bloquer
    const pts = ed.points.filter((p, i, t) => i === 0 || Od.cleVille(p.ville) !== Od.cleVille(t[i - 1].ville));
    if (pts.length < 2) return err('Indique au moins deux villes différentes.');
    const P = ed.dates.prec, FMT = PH_DATE[P];
    const debut = Od.lireSaisieDate(ed.dates.debut, P), fin = Od.lireSaisieDate(ed.dates.fin, P);
    if (debut === null) return err(`Date de départ incomplète (format ${FMT}), ou laisse-la vide.`);
    if (fin === null) return err(`Date de retour incomplète (format ${FMT}), ou laisse-la vide.`);
    if (debut && fin && Od.finPeriode(fin) < Od.debutPeriode(debut)) return err('La date de retour est avant la date de départ.');
    const net = c => ({ n: c.n, cc: c.cc, lat: c.lat, lon: c.lon });
    const { etapes, trajets } = depuisPoints(pts.map(p => ({ ...p, ville: net(p.ville) })));
    const v = { id: edOrig ? edOrig.id : Od.id(), statut: Od.statutAuto(debut, fin || debut, ed.statut), debut: debut || '', fin: fin || debut || '', etapes, trajets };
    v.titre = (ed.titre || '').trim() || titreAuto(v);
    if (edOrig && edOrig.demo) v.demo = true;
    if (edOrig) for (const k of ['valise', 'reservations', 'depenses', 'budget', 'avant', 'avantPerso', 'alarmeValise', 'alarmeVue']) if (edOrig[k]) v[k] = edOrig[k];
    const modif = !!edOrig, avantModif = voyages, orig = edOrig;
    voyages = edOrig ? voyages.map(x => (x.id === v.id ? v : x)) : [...voyages, v];
    if (!await sauver()) { voyages = avantModif; Od.nonEcrits.delete('voyages'); $('#non-enregistre').hidden = true; return err('Pas enregistré : la mémoire du téléphone est peut-être pleine. Libère de la place, puis touche de nouveau Enregistrer.'); }
    ed = null; tout();
    if (modif) await decaler(orig, v);
    if (modif && v.alarmeValise && Od.Alarme) Od.Alarme.planifier(v);
    detailVoyage(v.id);
    toast(modif ? 'Voyage modifié' : 'Voyage ajouté');
  }

  /* ---------- Tout redessiner ---------- */
  function tout() { majCarte(); if (Od.Alarme) Od.Alarme.bandeau(); if (onglet === 'voyages') listeVoyages(); if (onglet === 'stats' && Od.Stats) Od.Stats.afficher(); }

  /* ---------- Changement de jour ou retour dans l'appli : statuts et compteurs à jour ---------- */
  let jourVu = Od.auj();
  function recalculer(force) {
    if (!force && jourVu === Od.auj()) return;
    jourVu = Od.auj();
    let corrige = false;
    for (const x of voyages) { const s = Od.statutAuto(x.debut, x.fin, x.statut); if (s !== x.statut) { x.statut = s; corrige = true; } }
    if (corrige) sauver();
    if (!finPlacer) tout();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recalculer(true); });
  setInterval(() => { recalculer(); if (onglet === 'carte' && !ouverte() && !finPlacer) infoCarte(); }, 60000);

  /* ---------- Bouton retour Android ---------- */
  function retour() {
    if (repondre) { repondre(false); return true; }
    if (Od.Vue && Od.Vue.fermer()) return true;
    if (finPlacer) { finPlacer(false); return true; }
    if (ouverte()) { const f = precedent || fermer; quitter(f); return true; }
    if (onglet !== 'carte') { aller('carte'); return true; }
    return false;
  }
  const Cap = window.Capacitor;
  if (Od.natif()) {
    const App = Od.plugin('App');
    App.addListener('backButton', () => { if (!retour()) App.exitApp(); });
    App.addListener('appStateChange', e => { if (e && e.isActive) recalculer(true); });
  }
  Od.lienMaps = a => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a);

  /** Photos de billets qui n'appartiennent plus à aucune réservation */
  let photosAuDemarrage = []; // jamais une photo ajoutée depuis l'ouverture
  async function menage() {
    if (Od.panne || ouverte() || $('#toast').classList.contains('actif')) return;
    const l = await Od.lire('voyages', []); if (Od.panne || !Array.isArray(l) || !l.length) return;
    const utiles = new Set(l.flatMap(v => (v.reservations || []).flatMap(x => (x.photos || []).map(i => 'photo:' + i))));
    for (const c of photosAuDemarrage) if (!utiles.has(c)) await Od.supprimer(c);
  }

  /* ---------- API pour les autres modules ---------- */
  Od.ui = { ongletActif: () => onglet, sauverVoyages: () => { const p = sauver(); tout(); return p; }, confirmer, annulable, retour, recalculer, majInfo: infoCarte, nav, blocDates, ouvrir, fermer, toast, aller, detailVoyage, fichePays, ficheVille, suggerer, fermerSuggestions, champVille, voyages: () => voyages, ouverte };

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    ciel(); addEventListener('resize', ciel);
    nav(); boutonsCarte();
    const [v, r] = await Promise.all([Od.lire('voyages', []), Od.lire('reglages', null), Od.chargerNomsPays()]);
    if (Od.panne) { ecranPanne(); }
    else photosAuDemarrage = (await Od.cles().catch(() => [])).filter(c => String(c).startsWith('photo:'));
    voyages = Array.isArray(v) ? v : [];
    // statut recalculé d'après les dates (un voyage à venir ne peut pas être « réalisé », et inversement)
    let corrige = false;
    for (const x of voyages) { const s = Od.statutAuto(x.debut, x.fin, x.statut); if (s !== x.statut) { x.statut = s; corrige = true; } }
    if (corrige) sauver();
    if (r) reglages = { ...reglages, ...r, filtres: { annee: '', statut: '', modes: [], ...(r.filtres || {}) } };
    await Od.Carte.init($('#carte'), { pays: fichePays, ville: ficheVille });
    Od.Carte.setVue(reglages.vue); majBoutonVue();
    majCarte();
    Od.Carte.recentrer(true);
    setTimeout(() => menage().catch(e => console.warn(e)), 6000);
    setTimeout(() => Od.chargerVilles(), 1500); // prépare la recherche de villes
  }
  Od.demarre = demarrer().then(() => true, e => { console.error(e); toast('Erreur au démarrage : ' + e.message); return false; });

  if ('serviceWorker' in navigator && !(Cap && Cap.isNativePlatform && Cap.isNativePlatform()) && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
