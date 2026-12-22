/* Odyssée — liens utiles pour préparer un voyage */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const L = Od.Liens = {};
  const CATS = [
    ['vols', 'Vols'], ['logement', 'Logement'], ['trains', 'Trains, bus, bateaux, voitures'],
    ['place', 'Sur place'], ['formalites', 'Formalités, documents, santé'], ['demarches', 'Sécurité et conseils aux voyageurs'], ['perso', 'Mes liens']
  ];
  const DEFAUT = [
    ['vols', 'Google Flights', 'https://www.google.com/travel/flights', 'Comparer les vols, suivre les prix'],
    ['vols', 'Skyscanner', 'https://www.skyscanner.es', 'Recherche de vols par mois ou « partout »'],
    ['vols', 'Flightradar24', 'https://www.flightradar24.com', 'Suivre un vol en direct'],
    ['logement', 'Booking', 'https://www.booking.com', 'Hôtels et appartements'],
    ['logement', 'Airbnb', 'https://www.airbnb.fr', 'Logements chez l’habitant'],
    ['logement', 'Google Hôtels', 'https://www.google.com/travel/hotels', 'Comparer les prix des hôtels'],
    ['trains', 'Renfe', 'https://www.renfe.com', 'Trains en Espagne'],
    ['trains', 'SNCF Connect', 'https://www.sncf-connect.com', 'Trains en France'],
    ['trains', 'Trainline', 'https://www.thetrainline.com/fr', 'Trains et bus en Europe'],
    ['trains', 'BlaBlaCar', 'https://www.blablacar.fr', 'Covoiturage et bus'],
    ['place', 'Google Traduction', 'https://translate.google.com', 'Bouton « Conversation » pour parler en direct'],
    ['place', 'Google Maps', 'https://www.google.com/maps', 'Itinéraires ; cartes téléchargeables hors ligne dans l’appli'],
    ['place', 'Rome2Rio', 'https://www.rome2rio.com/fr', 'Comment aller d’un point à un autre'],
    ['place', 'Convertisseur XE', 'https://www.xe.com/fr/currencyconverter/', 'Taux de change'],
    ['place', 'Meteoblue', 'https://www.meteoblue.com/fr', 'Météo détaillée'],
    ['demarches', 'Conseils aux voyageurs', 'https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/', 'France Diplomatie : sécurité, formalités'],
    ['demarches', 'Fil d’Ariane', 'https://pastel.diplomatie.gouv.fr/fildariane/', 'Signaler son voyage au ministère (France)'],
    ['demarches', 'Recomendaciones de viaje', 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Recomendaciones-de-viaje.aspx', 'Ministerio de Asuntos Exteriores (España)']
  ].map(([cat, nom, url, desc], i) => ({ id: 'd' + i, cat, nom, url, desc }));
  // ajoutés en décembre 2026 (identifiants fixes, pour les proposer une seule fois aux listes existantes)
  DEFAUT.push(...[
    ['n1', 'formalites', 'Sherpa', 'https://apply.joinsherpa.com/travel-restrictions', 'Conditions d’entrée et visas selon ta nationalité'],
    ['n2', 'formalites', 'ESTA (États-Unis)', 'https://esta.cbp.dhs.gov', 'Autorisation de voyage : uniquement sur ce site officiel'],
    ['n3', 'formalites', 'Passeport français (ANTS)', 'https://passeport.ants.gouv.fr', 'Pré-demande et suivi du passeport'],
    ['n4', 'formalites', 'Cita previa DNI y pasaporte', 'https://www.citapreviadnie.es', 'Rendez-vous pour DNI et passeport espagnols'],
    ['n5', 'formalites', 'Institut Pasteur', 'https://www.pasteur.fr/fr/sante/vaccinations-internationales-et-conseils-aux-voyageurs', 'Vaccins, paludisme et santé par pays'],
    ['n6', 'place', 'Airalo (eSIM)', 'https://www.airalo.com', 'Internet mobile hors de l’Union européenne'],
    ['n7', 'place', 'Moovit', 'https://moovitapp.com', 'Transports en commun en ville'],
    ['n8', 'place', 'GetYourGuide', 'https://www.getyourguide.fr', 'Visites et activités'],
    ['n9', 'place', 'Weather Spark', 'https://fr.weatherspark.com', 'Climat moyen mois par mois'],
    ['n10', 'trains', 'DiscoverCars', 'https://www.discovercars.com', 'Comparer les locations de voiture'],
    ['n11', 'trains', 'Direct Ferries', 'https://www.directferries.fr', 'Ferries et bateaux'],
    ['n12', 'vols', 'AirHelp', 'https://www.airhelp.com/fr/', 'Indemnisation d’un vol retardé ou annulé']
  ].map(([id, cat, nom, url, desc]) => ({ id, cat, nom, url, desc })));

  let liens = [];
  let organiser = false;
  let ed = null, edOrig = null;
  const sauver = () => Od.ecrire('liens', liens);
  const lienOk = u => /^https?:\/\/[^\s.]+\.\S+$/i.test(u);
  const COULS = ['#f4c46b', '#7fd6c2', '#f08a7e', '#7fb2ff', '#c9a3ff', '#9fe08a'];
  const coul = s => COULS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COULS.length];
  const hote = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

  /* ---------- Ouverture d'un lien externe ---------- */
  const natif = () => window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform();
  Od.ouvrirExterne = url => {
    if (!lienOk(url)) return;
    // dans l'APK, une adresse externe s'ouvre dans le navigateur ou l'appli correspondante
    if (natif()) location.href = url;
    else window.open(url, '_blank', 'noopener');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-externe]');
    if (!a) return;
    e.preventDefault(); Od.ouvrirExterne(a.getAttribute('href'));
  });

  /* ---------- Liste ---------- */
  function ligne(l, i, n) {
    const ini = (l.nom.trim()[0] || '?').toUpperCase();
    const c = coul(l.nom);
    const gauche = `<span class="lien-ini" style="color:${c};border-color:${c}55;background:${c}14">${esc(ini)}</span>`;
    const txt = `<span class="txt"><span class="t">${esc(l.nom)}</span><span class="p">${esc(l.desc || hote(l.url))}</span></span>`;
    if (!organiser) return `<a class="lien" href="${esc(l.url)}" data-externe>${gauche}${txt}${ico('externe', 'ext')}</a>`;
    return `<div class="lien orga">${gauche}${txt}
      <button class="mini" data-lo="haut" data-id="${l.id}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">${ico('fleche_haut')}</button>
      <button class="mini" data-lo="bas" data-id="${l.id}" ${i === n - 1 ? 'disabled' : ''} aria-label="Descendre">${ico('fleche_bas')}</button>
      <button class="mini" data-lo="modif" data-id="${l.id}" aria-label="Modifier">${ico('crayon')}</button></div>`;
  }
  L.liste = () => {
    const z = $('#liste-liens');
    let h = '';
    for (const [cat, nom] of CATS) {
      const l = liens.filter(x => x.cat === cat);
      if (!l.length && !(organiser && cat === 'perso')) continue;
      h += `<div class="section-titre">${esc(nom)}</div>${l.map((x, i) => ligne(x, i, l.length)).join('')}`;
    }
    if (organiser) h += `<div style="display:flex;flex-direction:column;gap:8px;margin-top:20px"><button class="bouton plein" data-lo="ajout">${ico('plus')}Ajouter un lien</button><button class="bouton ligne" data-lo="defaut">Rétablir les liens d’origine</button></div>`;
    else h += `<p class="ligne-info" style="margin-top:20px">Touche « Organiser » pour ajouter tes liens, les modifier ou changer l’ordre.</p>`;
    z.innerHTML = h;
    $('#b-organiser').textContent = organiser ? 'Terminé' : 'Organiser';
  };
  $('#b-organiser').onclick = () => { organiser = !organiser; L.liste(); };
  $('#liste-liens').addEventListener('click', e => {
    const b = e.target.closest('[data-lo]'); if (!b) return;
    const a = b.dataset.lo, id = b.dataset.id;
    if (a === 'ajout') return editeur(null);
    if (a === 'modif') return editeur(liens.find(x => x.id === id));
    if (a === 'defaut') return confirmerDefaut();
    const l = liens.find(x => x.id === id); if (!l) return;
    const memes = liens.filter(x => x.cat === l.cat);
    const j = memes.indexOf(l) + (a === 'haut' ? -1 : 1);
    if (j < 0 || j >= memes.length) return;
    const autre = memes[j];
    const ia = liens.indexOf(l), ib = liens.indexOf(autre);
    [liens[ia], liens[ib]] = [liens[ib], liens[ia]];
    sauver(); L.liste();
  });
  function confirmerDefaut() {
    ui.ouvrir({
      titre: 'Rétablir les liens d’origine ?',
      corps: '<p class="ligne-info">Les liens fournis avec l’appli reviennent dans leur ordre d’origine. Tes liens personnels sont gardés.</p>',
      pied: '<button class="bouton ligne" id="ld-non">Annuler</button><button class="bouton plein" id="ld-oui">Rétablir</button>'
    });
    $('#ld-non').onclick = ui.fermer;
    $('#ld-oui').onclick = () => {
      liens = [...DEFAUT.map(x => ({ ...x })), ...liens.filter(x => !DEFAUT.some(d => d.id === x.id))];
      sauver(); ui.fermer(); L.liste(); ui.toast('Liens d’origine rétablis');
    };
  }

  /* ---------- Éditeur ---------- */
  function editeur(l) {
    edOrig = l;
    ed = l ? { ...l } : { nom: '', url: 'https://', desc: '', cat: 'perso' };
    ui.ouvrir({
      titre: l ? 'Modifier le lien' : 'Nouveau lien', corps: '', garde: true, fermeture: () => { ed = null; },
      pied: `${l ? `<button class="bouton danger" id="le-suppr" aria-label="Supprimer">${ico('poubelle')}</button>` : ''}<button class="bouton ligne" id="le-annuler">Annuler</button><button class="bouton plein" id="le-ok">Enregistrer</button>`
    });
    $('#f-corps').innerHTML = `
      <label class="champ"><span>Nom</span><input type="text" id="le-nom" value="${esc(ed.nom)}" maxlength="50" placeholder="Ex. : Ryanair"></label>
      <label class="champ"><span>Adresse</span><input type="text" inputmode="url" id="le-url" value="${esc(ed.url)}" autocomplete="off" spellcheck="false"></label>
      <label class="champ"><span>Description (facultatif)</span><input type="text" id="le-desc" value="${esc(ed.desc)}" maxlength="80"></label>
      <div class="champ"><span>Catégorie</span><div class="chips" id="le-cats">${CATS.map(([c, n]) => `<button class="chip ${ed.cat === c ? 'on' : ''}" data-lc="${c}">${esc(n)}</button>`).join('')}</div></div>
      <div class="erreur" id="le-erreur" role="alert"></div>`;
    $('#le-cats').onclick = e => { const b = e.target.closest('[data-lc]'); if (!b) return; ed.cat = b.dataset.lc; document.querySelectorAll('[data-lc]').forEach(x => x.classList.toggle('on', x === b)); };
    $('#le-annuler').onclick = ui.fermer;
    $('#le-ok').onclick = () => {
      const nom = $('#le-nom').value.trim(), url = $('#le-url').value.trim(), desc = $('#le-desc').value.trim();
      if (!nom) return ($('#le-erreur').textContent = 'Donne un nom au lien.');
      if (!lienOk(url)) return ($('#le-erreur').textContent = 'L’adresse doit commencer par https:// (ex. : https://www.ryanair.com).');
      const n = { id: edOrig ? edOrig.id : 'p' + Od.id(), nom, url, desc, cat: ed.cat };
      if (edOrig) liens = liens.map(x => (x.id === n.id ? n : x));
      else liens.push(n);
      sauver(); ui.fermer(); L.liste(); ui.toast(edOrig ? 'Lien modifié' : 'Lien ajouté');
    };
    if (l) $('#le-suppr').onclick = () => {
      $('#f-pied').innerHTML = '<button class="bouton ligne" id="le-non">Annuler</button><button class="bouton danger" id="le-oui">Supprimer ce lien</button>';
      $('#le-non').onclick = () => editeur(l);
      $('#le-oui').onclick = () => { const avant = liens; liens = liens.filter(x => x.id !== l.id); sauver(); ui.fermer(); L.liste(); ui.annulable('Lien supprimé', () => { liens = avant; sauver(); L.liste(); }); };
    };
  }

  Promise.all([Od.lire('liens', null), Od.lire('liens-vus', null)]).then(([l, vus]) => {
    if (!Array.isArray(l)) liens = DEFAUT.map(x => ({ ...x }));
    else {
      liens = l;
      // nouveaux liens fournis : ajoutés une seule fois (ceux que tu as supprimés ne reviennent pas)
      const deja = new Set(vus || DEFAUT.filter(x => /^d\d+$/.test(x.id)).map(x => x.id));
      const nouveaux = DEFAUT.filter(x => !deja.has(x.id) && !liens.some(y => y.id === x.id));
      if (nouveaux.length) { liens.push(...nouveaux.map(x => ({ ...x }))); sauver(); }
    }
    Od.ecrire('liens-vus', DEFAUT.map(x => x.id));
    if (document.querySelector('#e-liens.actif')) L.liste();
  });
})();
