/* Odyssée — données : stockage, villes, pays, calculs */
'use strict';
const Od = window.Od = {};
Od.VERSION = '0.7.2';

/* ---------- Utilitaires ---------- */
Od.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
Od.norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-'’.]/g, ' ').replace(/\s+/g, ' ').trim();
Od.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
Od.nombre = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
const fmtJour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' });
/* Dates à précision variable : 'AAAA-MM-JJ', 'AAAA-MM' ou 'AAAA' */
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
Od.precision = s => (!s ? '' : s.length >= 10 ? 'jour' : s.length === 7 ? 'mois' : 'annee');
Od.debutPeriode = s => (!s ? '' : s.length >= 10 ? s : s.length === 7 ? s + '-01' : s + '-01-01');
Od.finPeriode = s => {
  if (!s) return '';
  if (s.length >= 10) return s;
  if (s.length === 4) return s + '-12-31';
  const [y, m] = s.split('-').map(Number);
  return `${s}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};
Od.date = s => {
  if (!s) return '';
  if (s.length === 4) return s;
  if (s.length === 7) return `${MOIS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
  return fmtJour.format(new Date(s + 'T12:00:00'));
};
Od.mois = s => s ? fmtMois.format(new Date(Od.debutPeriode(s) + 'T12:00:00')) : '';
Od.periode = v => {
  if (!v.debut) return 'Dates non précisées';
  if (!v.fin || v.fin === v.debut) return Od.date(v.debut);
  if (Od.precision(v.debut) !== 'jour' || Od.precision(v.fin) !== 'jour') {
    if (v.debut.length === 7 && v.fin.length === 7 && v.debut.slice(0, 4) === v.fin.slice(0, 4)) return `${MOIS[+v.debut.slice(5, 7) - 1]} – ${Od.date(v.fin)}`;
    return `${Od.date(v.debut)} – ${Od.date(v.fin)}`;
  }
  const a = new Date(v.debut + 'T12:00:00'), b = new Date(v.fin + 'T12:00:00');
  if (a.getFullYear() === b.getFullYear()) {
    const j = new Intl.DateTimeFormat('fr-FR', a.getMonth() === b.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'long' });
    return `${j.format(a)} – ${Od.date(v.fin)}`;
  }
  return `${Od.date(v.debut)} – ${Od.date(v.fin)}`;
};
/** Saisie clavier → valeur ISO selon la précision ; null si invalide, '' si vide */
Od.lireSaisieDate = (txt, precision) => {
  const c = String(txt || '').replace(/\D/g, '');
  if (!c) return '';
  const an = y => y >= 1900 && y <= 2100;
  if (precision === 'annee') { if (c.length !== 4 || !an(+c)) return null; return c; }
  if (precision === 'mois') {
    if (c.length !== 6) return null;
    const m = +c.slice(0, 2), y = +c.slice(2);
    if (m < 1 || m > 12 || !an(y)) return null;
    return `${y}-${String(m).padStart(2, '0')}`;
  }
  if (c.length !== 8) return null;
  const j = +c.slice(0, 2), m = +c.slice(2, 4), y = +c.slice(4);
  const dt = new Date(y, m - 1, j);
  if (!an(y) || dt.getMonth() !== m - 1 || dt.getDate() !== j) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
};
/** Valeur ISO → texte affiché dans le champ (JJ/MM/AAAA, MM/AAAA, AAAA) */
Od.saisieDepuisIso = (s, precision) => {
  if (!s) return '';
  const [y, m, j] = s.split('-');
  if (precision === 'annee') return y;
  if (precision === 'mois') return m ? `${m}/${y}` : '';
  return j ? `${j}/${m}/${y}` : '';
};
/** Convertit une valeur ISO vers une autre précision (en gardant ce qui est connu) */
Od.versPrecision = (s, precision) => {
  if (!s) return '';
  if (precision === 'annee') return s.slice(0, 4);
  if (precision === 'mois') return s.length >= 7 ? s.slice(0, 7) : '';
  return s.length >= 10 ? s : '';
};
/** Masque de saisie : ajoute les « / » au fil de la frappe */
Od.masqueDate = (txt, precision) => {
  const c = String(txt || '').replace(/\D/g, '').slice(0, precision === 'annee' ? 4 : precision === 'mois' ? 6 : 8);
  if (precision === 'annee') return c;
  if (precision === 'mois') return c.length > 2 ? c.slice(0, 2) + '/' + c.slice(2) : c;
  return [c.slice(0, 2), c.slice(2, 4), c.slice(4)].filter(Boolean).join('/');
};
Od.dans = s => {
  const j = Math.round((new Date(Od.debutPeriode(s) + 'T12:00:00') - new Date(new Date().toDateString() + ' 12:00')) / 864e5);
  if (j <= 0) return j === 0 ? "aujourd'hui" : 'en cours';
  if (j === 1) return 'demain';
  if (j < 45) return `dans ${j} jours`;
  const m = Math.round(j / 30.4);
  return m < 18 ? `dans ${m} mois` : `dans ${Math.round(j / 365)} ans`;
};

/* ---------- Plugins natifs (APK) : Capacitor.registerPlugin, une seule fois par plugin ---------- */
const plugins = {};
Od.natif = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
Od.pluginDispo = nom => Od.natif() && !!(Capacitor.isPluginAvailable && Capacitor.isPluginAvailable(nom));
Od.plugin = nom => (Od.natif() ? (plugins[nom] || (plugins[nom] = Capacitor.registerPlugin(nom))) : null);

/* ---------- Icônes (tracés Lucide, licence ISC) ---------- */
const P = {
  suivant: '<path d="m9 18 6-6-6-6"/>',
  reveil: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3M6.4 18.7 4 21M17.6 18.7 20 21"/>',
  carte: '<path d="M14.1 6 9.9 4 3 6v14l6.9-2 4.2 2L21 18V4z"/><path d="M9.9 4v14M14.1 6v14"/>',
  stats: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  voyages: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  notes: '<path d="M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h7M8 12h7M8 16h4"/>',
  coffre: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  liens: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  avion: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M12 3v7M8 21l2-4M16 21l-2-4"/><circle cx="8.5" cy="13.5" r=".5"/><circle cx="15.5" cy="13.5" r=".5"/>',
  voiture: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  bateau: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.4 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.9 5.3 2.8 7.8"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6M12 10v4M12 2v3"/>',
  bus: '<path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
  autre: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  centre: '<path d="M2 12h3M19 12h3M12 2v3M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
  filtre: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  poubelle: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  crayon: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  oeil: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  externe: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  fleche_haut: '<path d="m18 15-6-6-6 6"/>', fleche_bas: '<path d="m6 9 6 6 6-6"/>',
  calendrier: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  roue: '<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  empreinte: '<path d="M12 10a2 2 0 0 0-2 2c0 1 0 3.5-.6 5.5M14 13.1c0 2.4 0 6.4-1 8.9M17.3 21.5c.1-.6.4-2.3.5-3M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .1-5.4 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .3-2M8.7 22c.2-.7.4-1.4.5-2.1M9 6.8a6 6 0 0 1 9 5.2v2"/>',
  copier: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  alerte: '<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  valise: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M8 7v13M16 7v13"/>',
  document: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  ouvert: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.8-1.3"/>',
  lit: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  etoile: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'
};
Od.ico = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

Od.MODES = ['avion', 'train', 'voiture', 'bateau', 'bus', 'autre'];
Od.NOM_MODE = { avion: 'Avion', train: 'Train', voiture: 'Voiture', bateau: 'Bateau', bus: 'Bus', autre: 'Autre' };
Od.COUL_NUIT = { avion: '#f4c46b', train: '#7fd6c2', voiture: '#f08a7e', bateau: '#7fb2ff', bus: '#c9a3ff', autre: '#e6e9ff' };
Od.COUL_ESCALE = { nuit: { etape: '#fff6dc', vis: '#7fd6c2', non: '#8f9bc9' }, atlas: { etape: '#f7f6ef', vis: '#3f9a87', non: '#8a9a96' } };
Od.COUL_ATLAS = { avion: '#1f3b3a', train: '#c47a12', voiture: '#7a5c8c', bateau: '#2f6f9f', bus: '#a0522d', autre: '#5d6f6b' };

/* ---------- Stockage (IndexedDB, repli localStorage) ---------- */
const BASE = 'odyssee', MAGASIN = 'kv';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((ok, ko) => {
    if (!window.indexedDB) return ko(new Error('pas d’IndexedDB'));
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return dbp;
}
Od.lire = async (cle, defaut) => {
  try {
    const d = await db();
    return await new Promise((ok, ko) => {
      const r = d.transaction(MAGASIN).objectStore(MAGASIN).get(cle);
      r.onsuccess = () => ok(r.result === undefined ? defaut : r.result);
      r.onerror = () => ko(r.error);
    });
  } catch {
    try { const v = localStorage.getItem('od_' + cle); return v == null ? defaut : JSON.parse(v); } catch { return defaut; }
  }
};
Od.ecrire = async (cle, val) => {
  try {
    const d = await db();
    await new Promise((ok, ko) => {
      const t = d.transaction(MAGASIN, 'readwrite');
      t.objectStore(MAGASIN).put(val, cle);
      t.oncomplete = ok; t.onerror = () => ko(t.error);
    });
  } catch {
    try { localStorage.setItem('od_' + cle, JSON.stringify(val)); } catch (e) { console.warn('stockage impossible', e); }
  }
};
Od.supprimer = async cle => {
  try { const b = await db(); await new Promise((ok, ko) => { const t = b.transaction(MAGASIN, 'readwrite'); t.objectStore(MAGASIN).delete(cle); t.oncomplete = ok; t.onerror = () => ko(t.error); }); } catch {}
};
/** Toutes les entrées [clé, valeur] (sauvegarde) */
Od.lireTout = async () => {
  const b = await db();
  return new Promise((ok, ko) => {
    const res = [], r = b.transaction(MAGASIN).objectStore(MAGASIN).openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { res.push([c.key, c.value]); c.continue(); } else ok(res); };
    r.onerror = () => ko(r.error);
  });
};
/** Remplace tout le contenu (restauration) */
Od.remplacerTout = async entrees => {
  const b = await db();
  await new Promise((ok, ko) => {
    const t = b.transaction(MAGASIN, 'readwrite'), s = t.objectStore(MAGASIN);
    s.clear(); for (const [k, v] of entrees) s.put(v, k);
    t.oncomplete = ok; t.onerror = () => ko(t.error);
  });
};
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- Pays ---------- */
Od.nomsPays = {};
Od.chargerNomsPays = async () => { Od.nomsPays = await (await fetch('./data/noms-pays.json')).json(); };
Od.nomPays = cc => Od.nomsPays[cc] || cc;

/* ---------- Villes (base hors ligne) ---------- */
let villes = null, villesP = null;
Od.chargerVilles = () => villesP || (villesP = fetch('./data/villes.txt').then(r => r.text()).then(t => {
  villes = t.split('\n').map(l => {
    const [n, fr, cc, lat, lon, pop, pres] = l.split('|');
    return { n, fr, cc, lat: +lat, lon: +lon, pop: +pop || 0, pres: pres || '', k1: Od.norm(n), k2: fr ? Od.norm(fr) : '' };
  });
  return villes;
}));
Od.chercherVilles = async (q, max = 15) => {
  const s = Od.norm(q);
  if (s.length < 2) return [];
  await Od.chargerVilles();
  const debut = [], contient = [];
  for (const v of villes) {
    const a = v.k2 && v.k2.startsWith(s), b = v.k1.startsWith(s);
    if (a || b) { debut.push(v); if (debut.length >= max * 3) break; }
    else if (contient.length < max && s.length >= 3 && (v.k1.includes(' ' + s) || (v.k2 && v.k2.includes(' ' + s)))) contient.push(v);
  }
  // les noms français exacts d'abord, puis par population (ordre du fichier)
  debut.sort((x, y) => (y.k2 === s || y.k1 === s) - (x.k2 === s || x.k1 === s));
  return [...debut, ...contient].slice(0, max).map(v => ({ n: v.fr || v.n, cc: v.cc, lat: v.lat, lon: v.lon, pop: v.pop, pres: v.pres }));
};
/** Ville dont le nom correspond exactement au texte tapé (la plus peuplée), sinon null */
Od.villeExacte = async texte => {
  const s = Od.norm(texte);
  if (s.length < 2) return null;
  const r = await Od.chercherVilles(texte, 40);
  return r.find(v => Od.norm(v.n) === s) || null;
};
Od.habitants = p => !p ? '' : p >= 1e6 ? `${(p / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M hab.` : `${Od.nombre(p >= 10000 ? Math.round(p / 1000) * 1000 : Math.round(p / 100) * 100)} hab.`;

/* ---------- Calculs ---------- */
const R = 6371;
Od.distance = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
Od.cleVille = v => `${v.n}|${v.cc}`;
/** Points d'un trajet i (étape, escales…, étape) */
Od.pointsTrajet = (v, i) => [v.etapes[i], ...((v.trajets[i] && v.trajets[i].escales) || []).map(e => e.ville), v.etapes[i + 1]].filter(Boolean);
/** Tronçons d'un trajet : chaque escale peut avoir son propre transport pour la suite (escale.mode) */
Od.segmentsTrajet = (v, i) => {
  const t = v.trajets[i]; if (!t) return [];
  const pts = Od.pointsTrajet(v, i), es = t.escales || [], segs = [];
  for (let j = 1; j < pts.length; j++) segs.push({ de: pts[j - 1], a: pts[j], mode: j === 1 ? t.mode : (es[j - 2] && es[j - 2].mode) || t.mode });
  return segs;
};
Od.modesTrajet = t => [t.mode, ...(t.escales || []).map(e => e.mode || t.mode)];
Od.kmVoyage = v => v.trajets.reduce((s, t, i) => { const p = Od.pointsTrajet(v, i); for (let j = 1; j < p.length; j++) s += Od.distance(p[j - 1], p[j]); return s; }, 0);
/** Villes d'un voyage comptées comme visitées (étapes + escales cochées) */
Od.villesVoyage = v => {
  const l = [...v.etapes];
  v.trajets.forEach(t => (t.escales || []).forEach(e => { if (e.compte) l.push(e.ville); }));
  return l.filter(Boolean);
};
Od.NB_PAYS_MONDE = 195;
Od.bilan = voyages => {
  const faits = voyages.filter(v => v.statut === 'fait');
  const villes = new Map(), pays = new Set(), kmMode = {};
  let km = 0, trajets = 0;
  for (const v of faits) {
    for (const c of Od.villesVoyage(v)) { villes.set(Od.cleVille(c), c); pays.add(c.cc); }
    v.trajets.forEach((t, i) => {
      for (const s of Od.segmentsTrajet(v, i)) { const d = Od.distance(s.de, s.a); km += d; kmMode[s.mode] = (kmMode[s.mode] || 0) + d; }
      trajets++;
    });
  }
  const prevus = new Set();
  voyages.filter(v => v.statut === 'prevu').forEach(v => Od.villesVoyage(v).forEach(c => { if (!pays.has(c.cc)) prevus.add(c.cc); }));
  return { villes, pays, prevus, km, kmMode, trajets, voyages: faits.length, pct: pays.size / Od.NB_PAYS_MONDE * 100 };
};
/** Statut déduit des dates : terminé → réalisé ; à venir ou en cours → prévu ; sans date → inchangé */
Od.statutAuto = (debut, fin, statut) => {
  if (!debut) return statut;
  const auj = new Date().toISOString().slice(0, 10);
  return Od.finPeriode(fin || debut) < auj ? 'fait' : 'prevu';
};
Od.annee = v => (v.debut || '').slice(0, 4);
Od.resumeItineraire = v => v.etapes.map(e => e.n).join(' → ');

/* ---------- Exemple (pour découvrir l'appli) ---------- */
Od.exemple = () => {
  const V = (n, cc, lat, lon) => ({ n, cc, lat, lon });
  const zgz = V('Saragosse', 'ES', 41.656, -0.877), par = V('Paris', 'FR', 48.853, 2.349), bdx = V('Bordeaux', 'FR', 44.841, -0.58),
    lon = V('Londres', 'GB', 51.509, -0.126), rom = V('Rome', 'IT', 41.892, 12.511), mrk = V('Marrakech', 'MA', 31.634, -8),
    ber = V('Berlin', 'DE', 52.524, 13.411), nyc = V('New York', 'US', 40.714, -74.006), mad = V('Madrid', 'ES', 40.417, -3.704),
    lis = V('Lisbonne', 'PT', 38.717, -9.133), bru = V('Bruxelles', 'BE', 50.85, 4.349), ath = V('Athènes', 'GR', 37.984, 23.728);
  const T = (mode, escales = []) => ({ mode, escales: escales.map(e => ({ ville: e, duree: '', compte: false })) });
  const an = new Date().getFullYear();
  const v = (titre, statut, debut, fin, etapes, trajets) => ({ id: Od.id(), titre, statut, debut, fin, etapes, trajets, demo: true });
  return [
    v('Paris et Berlin en train', 'fait', '2019-04-12', '2019-04-21', [zgz, par, ber, bru, par, zgz], [T('train'), T('train'), T('train'), T('train'), T('train')]),
    v('Bordeaux puis Londres', 'fait', '2021-07-02', '2021-07-14', [zgz, bdx, lon], [T('voiture'), T('avion')]),
    v('Rome', 'fait', '2022-10-28', '2022-11-02', [zgz, rom], [T('avion')]),
    v('New York', 'fait', '2023-08-05', '2023-08-19', [zgz, nyc], [T('avion', [mad])]),
    v('Lisbonne', 'fait', '2024-04-01', '2024-04-07', [zgz, lis], [T('voiture')]),
    v('Marrakech', 'fait', '2025-12-20', '2025-12-28', [zgz, mrk], [T('avion')]),
    v('Athènes', 'prevu', `${an + 1}-04-14`, `${an + 1}-04-21`, [zgz, ath], [T('avion')])
  ];
};
