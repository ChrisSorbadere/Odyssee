/* Odyssée — carte : globe (nuit étoilée) et atlas, zoom, gestes */
'use strict';
(() => {
  const C = Od.Carte = {};
  const d3g = window.d3;
  let cv, ctx, W = 0, H = 0, dpr = 1, rappels = {};
  let HAUT = 0, BAS = 0, CY = 0, obstacles = []; // zone libre entre l'en-tête et la carte du bas, boutons à ne pas couvrir
  let vue = 'globe';
  const monde = {}; // { '110m': {fc, bordures}, '50m': ... }
  let chargement50 = null;
  // état des deux vues
  let rot = [10, -38], z = 1;          // globe
  let k = 2.2, tx = 0, ty = 0;         // atlas (k = zoom, tx/ty = décalage en px)
  let atlasInit = false, kMin = 1;
  const ZMAX_G = 14, KMAX = 28;
  // données affichées
  let D = { escVis: new Set(), trajets: [], villes: [], escales: [], visites: new Set(), prevus: new Set(), fcV: null, fcP: null, fcN: null, cleFc: '' };
  let villesVoyages = [];

  const projG = d3g.geoOrthographic().clipAngle(90).precision(0.35);
  const projA = d3g.geoNaturalEarth1().precision(0.35);
  const sphere = { type: 'Sphere' };
  const graticule = d3g.geoGraticule10();

  const proj = () => (vue === 'globe' ? projG : projA);
  const R0 = () => Math.max(60, Math.min(W * 0.52, (BAS - HAUT) / 2 + 4));
  let sA0 = 1;
  function maj() {
    projG.scale(R0() * z).translate([W / 2, CY]).rotate([rot[0], rot[1]]);
    projA.scale(sA0 * k).translate([W / 2 + tx, CY + ty]);
  }

  /* ---------- Chargement des contours ----------
     Tout est découpé en petits morceaux (polygones, portions de lignes) avec leur position :
     seuls les morceaux visibles sont dessinés, ce qui garde le zoom fluide. */
  const OM = [['GF', -53, 4, 5], ['MQ', -61, 14.65, .6], ['GP', -61.4, 16.2, .8], ['RE', 55.5, -21.1, 1], ['YT', 45.1, -12.8, 1]]; // outre-mer dessiné avec la France dans le fond de carte
  const S_A = 1000; // échelle des tracés préparés pour l'atlas
  const projP = d3g.geoNaturalEarth1().precision(0.3).scale(S_A).translate([0, 0]), pathP = d3g.geoPath(projP);
  function morceau(geom, pts, c) {
    const m = [0, 0, 0], rad = Math.PI / 180;
    for (const [lo, la] of pts) { m[0] += Math.cos(la * rad) * Math.cos(lo * rad); m[1] += Math.cos(la * rad) * Math.sin(lo * rad); m[2] += Math.sin(la * rad); }
    const ctr = [Math.atan2(m[1], m[0]) / rad, Math.atan2(m[2], Math.hypot(m[0], m[1])) / rad];
    let ray = 0; for (const q of pts) ray = Math.max(ray, d3g.geoDistance(q, ctr));
    return { geom, ctr, ray, c };
  }
  const prepAtlas = o => { if (!o.p2) { o.p2 = new Path2D(pathP(o.geom) || ''); o.bb = pathP.bounds(o.geom); } return o; };
  function lignes(ml) {
    const l = [];
    for (const c of ml.coordinates) for (let i = 0; i < c.length - 1; i += 50) { const pts = c.slice(i, i + 51); l.push(morceau({ type: 'LineString', coordinates: pts }, pts)); }
    return l;
  }
  async function chargerMonde(r) {
    const t = await (await fetch(`./data/pays-${r}.json`)).json();
    const fc = topojson.feature(t, t.objects.countries), terres = [];
    for (const f of fc.features) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      for (const co of polys) {
        const o = morceau({ type: 'Polygon', coordinates: co }, co[0], f.properties.c);
        if (o.c === 'FR') { const x = OM.find(([, lo, la, d]) => Math.abs(o.ctr[0] - lo) < d && Math.abs(o.ctr[1] - la) < d); if (x) o.c = x[0]; }
        o.n = f.properties.n; terres.push(o);
      }
    }
    monde[r] = { terres, bordures: lignes(topojson.mesh(t, t.objects.countries, (a, b) => a !== b)), cotes: lignes(topojson.mesh(t, t.objects.countries, (a, b) => a === b)) };
    D.cleFc = '';
  }
  // pendant un geste sur le globe à zoom moyen (beaucoup de côtes à l'écran), contours simplifiés ; détaillés dès l'arrêt
  let mouvement = 0, finMvt = 0;
  const enMouvement = () => { mouvement = performance.now(); clearTimeout(finMvt); finMvt = setTimeout(() => dessiner(), 180); };
  const resolution = () => {
    const fin = vue === 'globe' ? z > 2.3 : k > 3.2;
    if (fin && !monde['50m'] && !chargement50) chargement50 = chargerMonde('50m').then(dessiner).catch(() => {});
    if (vue === 'globe' && z < 5 && performance.now() - mouvement < 160) return '110m';
    return fin && monde['50m'] ? '50m' : '110m';
  };
  function classerPays(r) {
    const cle = r + [...D.visites].join() + '|' + [...D.prevus].join();
    if (D.cleFc === cle) return;
    const V = [], Pr = [], N = [];
    for (const o of monde[r].terres) (D.visites.has(o.c) ? V : D.prevus.has(o.c) ? Pr : N).push(o);
    D.fcV = V; D.fcP = Pr; D.fcN = N;
    D.cleFc = cle;
  }

  /* ---------- Dessin ---------- */
  let demande = 0;
  function dessiner() { if (!demande) demande = requestAnimationFrame(() => { demande = 0; rendu(); }); }
  C.dessiner = dessiner;

  function rendu() {
    if (!W || !monde['110m']) return;
    maj();
    const r = resolution();
    classerPays(r);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    vue === 'globe' ? renduGlobe(r) : renduAtlas(r);
    epingle();
  }

  function renduGlobe(r) {
    const p = d3g.geoPath(projG, ctx), s = projG.scale(), cx = W / 2, cy = CY;
    const coin = Math.hypot(W / 2, Math.max(CY, H - CY)), lim = s <= coin ? Math.PI / 2 : Math.asin(coin / s), c0 = [-rot[0], -rot[1]];
    const vu = l => l.filter(o => d3g.geoDistance(o.ctr, c0) - o.ray < lim);
    const tracer = l => { ctx.beginPath(); for (const o of vu(l)) p(o.geom); };
    const remplir = (l, coul) => { if (!l.length) return; tracer(l); ctx.fillStyle = coul; ctx.fill(); };
    // halo
    const h = ctx.createRadialGradient(cx, cy, s * 0.92, cx, cy, s * 1.18);
    h.addColorStop(0, 'rgba(109,141,255,0.55)'); h.addColorStop(1, 'rgba(109,141,255,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(cx, cy, s * 1.18, 0, 7); ctx.fill();
    // mer
    const m = ctx.createRadialGradient(cx - s * .25, cy - s * .3, s * .1, cx, cy, s);
    m.addColorStop(0, '#27407f'); m.addColorStop(1, '#0e1838');
    ctx.fillStyle = m; ctx.beginPath(); p(sphere); ctx.fill();
    ctx.strokeStyle = 'rgba(143,166,255,0.09)'; ctx.lineWidth = .6; ctx.beginPath(); p(graticule); ctx.stroke();
    // terres
    remplir(D.fcN, '#34457f'); remplir(D.fcP, '#4d62a8'); remplir(D.fcV, '#7d9df0');
    ctx.strokeStyle = 'rgba(11,18,48,0.9)'; ctx.lineWidth = .7; tracer(monde[r].bordures); ctx.stroke();
    ctx.strokeStyle = 'rgba(170,190,255,0.35)'; ctx.lineWidth = .6; tracer(monde[r].cotes); ctx.stroke();
    // ombre de bord (relief)
    const o = ctx.createRadialGradient(cx, cy, s * .7, cx, cy, s);
    o.addColorStop(0, 'rgba(4,6,20,0)'); o.addColorStop(1, 'rgba(4,6,20,0.3)');
    ctx.fillStyle = o; ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); ctx.fill();
    // trajets
    for (const t of D.trajets) {
      const g = { type: 'LineString', coordinates: t.points.map(v => [v.lon, v.lat]) };
      ctx.setLineDash(t.prevu ? [1, 6] : []);
      ctx.lineCap = 'round';
      ctx.strokeStyle = Od.COUL_NUIT[t.mode] + '44'; ctx.lineWidth = 7; ctx.beginPath(); p(g); ctx.stroke();
      ctx.strokeStyle = Od.COUL_NUIT[t.mode]; ctx.lineWidth = 2.4; ctx.beginPath(); p(g); ctx.stroke();
    }
    ctx.setLineDash([]);
    const centre = [-rot[0], -rot[1]];
    const visible = v => d3g.geoDistance([v.lon, v.lat], centre) < Math.PI / 2 - 0.02;
    villesEtEtiquettes(visible, (x, y) => {
      // lumière de ville
      const l = ctx.createRadialGradient(x, y, 0, x, y, 13); l.addColorStop(0, 'rgba(255,233,176,0.9)'); l.addColorStop(1, 'rgba(255,201,94,0)');
      ctx.fillStyle = l; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff8e2'; ctx.strokeStyle = '#0b1230'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill(); ctx.stroke();
    }, (x, y) => {
      // escale non visitée : petit anneau gris-bleu
      ctx.fillStyle = '#0c1433'; ctx.strokeStyle = Od.COUL_ESCALE.nuit.non; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); ctx.stroke();
    }, (x, y) => {
      // escale visitée : point vert d'eau
      ctx.fillStyle = Od.COUL_ESCALE.nuit.vis + '40'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = Od.COUL_ESCALE.nuit.vis; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill();
    }, '600 13px Jost, sans-serif', '#ffffff', 'rgba(7,11,31,0.92)', false);
  }

  function renduAtlas(r) {
    const p = d3g.geoPath(projA, ctx), f = projA.scale() / S_A, [ox, oy] = projA.translate();
    const vu = l => l.filter(o => { const b = prepAtlas(o).bb; return b[1][0] * f + ox > 0 && b[0][0] * f + ox < W && b[1][1] * f + oy > 0 && b[0][1] * f + oy < H; });
    const enEchelle = g => { ctx.save(); ctx.transform(f, 0, 0, f, ox, oy); g(); ctx.restore(); };
    const remplir = (l, coul) => enEchelle(() => { ctx.fillStyle = coul; for (const o of vu(l)) ctx.fill(o.p2); });
    const tracer = (l, coul, ep) => enEchelle(() => { ctx.strokeStyle = coul; ctx.lineWidth = ep / f; for (const o of vu(l)) ctx.stroke(o.p2); });
    ctx.fillStyle = '#f7f6ef'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); p(sphere); ctx.clip();
    ctx.fillStyle = '#cfe3e6'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(31,59,58,0.18)'; ctx.lineWidth = .5; ctx.setLineDash([2, 2]); ctx.beginPath(); p(graticule); ctx.stroke(); ctx.setLineDash([]);
    remplir(D.fcN, '#fbfaf4'); remplir(D.fcP, '#f9ddab'); remplir(D.fcV, '#f2a93b');
    tracer(monde[r].bordures, 'rgba(16,40,43,0.5)', .6); tracer(monde[r].cotes, 'rgba(16,40,43,0.6)', .6);
    for (const t of D.trajets) {
      const g = { type: 'LineString', coordinates: t.points.map(v => [v.lon, v.lat]) };
      ctx.setLineDash(t.prevu ? [3, 4] : t.mode === 'train' ? [7, 2] : t.mode === 'bateau' ? [1, 3] : []);
      ctx.strokeStyle = Od.COUL_ATLAS[t.mode]; ctx.lineWidth = t.mode === 'avion' ? 1.4 : 2; ctx.beginPath(); p(g); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    ctx.strokeStyle = '#1f3b3a'; ctx.lineWidth = 1; ctx.beginPath(); p(sphere); ctx.stroke();
    villesEtEtiquettes(() => true, (x, y) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f7f6ef'; ctx.strokeStyle = '#1f3b3a'; ctx.lineWidth = 1.4; ctx.fillRect(-3, -3, 6, 6); ctx.strokeRect(-3, -3, 6, 6); ctx.restore();
    }, (x, y) => {
      ctx.fillStyle = '#f7f6ef'; ctx.strokeStyle = Od.COUL_ESCALE.atlas.non; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); ctx.stroke();
    }, (x, y) => {
      ctx.fillStyle = Od.COUL_ESCALE.atlas.vis; ctx.strokeStyle = '#1f3b3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 3.3, 0, 7); ctx.fill(); ctx.stroke();
    }, '600 12px Jost, sans-serif', '#10282b', 'rgba(255,255,255,0.92)', false);
    rose(34, HAUT + 34); echelle();
  }


  function villesEtEtiquettes(visible, pointEtape, pointEscale, pointEscaleVis, police, coulTexte, coulHalo, majuscules) {
    const P = proj(), boites = obstacles.slice();
    for (const e of D.escales) { if (!visible(e)) continue; const [x, y] = P([e.lon, e.lat]); pointEscale(x, y); }
    const pts = [];
    for (const v of D.villes) {
      if (!visible(v)) continue;
      const [x, y] = P([v.lon, v.lat]);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      (D.escVis.has(Od.cleVille(v)) ? pointEscaleVis : pointEtape)(x, y); pts.push({ v, x, y });
    }
    ctx.font = police; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const zoomEtiq = vue === 'globe' ? z : k / 2.2;
    const maxEtiq = pts.length <= 12 ? pts.length : Math.round(12 * zoomEtiq * zoomEtiq);
    let n = 0;
    for (const { v, x, y } of pts) {
      if (n >= maxEtiq) break;
      const txt = majuscules ? v.n.toUpperCase() : v.n;
      const w = ctx.measureText(txt).width;
      const essais = [[x + 7, y - 6], [x - 7 - w, y - 6], [x + 7, y + 8], [x - 7 - w, y + 8]];
      for (const [ex, ey] of essais) {
        const b = [ex - 2, ey - 8, ex + w + 2, ey + 8];
        if (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2) continue;
        if (boites.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        if (pts.some(q => q.x > b[0] - 3 && q.x < b[2] + 3 && q.y > b[1] - 3 && q.y < b[3] + 3)) continue;
        boites.push(b);
        ctx.strokeStyle = coulHalo; ctx.lineWidth = 3; ctx.strokeText(txt, ex, ey);
        ctx.fillStyle = coulTexte; ctx.fillText(txt, ex, ey);
        n++; break;
      }
    }
  }

  function epingle() {
    if (!choix || !choix.p) return;
    const [x, y] = proj()([choix.p.lon, choix.p.lat]);
    ctx.fillStyle = '#ff7a59'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); ctx.stroke();
  }
  /* Choix d'un endroit en touchant la carte (lieu ajouté à la main) */
  let choix = null;
  C.choisir = cb => { choix = cb ? { cb, p: null } : null; dessiner(); };

  function rose(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#1f3b3a'; ctx.fillStyle = '#1f3b3a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.stroke();
    ctx.globalAlpha = .4; ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, 19); ctx.moveTo(-19, 0); ctx.lineTo(19, 0); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(3.5, 0); ctx.lineTo(0, 12); ctx.lineTo(-3.5, 0); ctx.closePath(); ctx.fill();
    ctx.font = '600 9px Jost, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('N', 0, -25); ctx.textAlign = 'start';
    ctx.restore();
  }
  function echelle() {
    const a = projA.invert([W / 2 - 50, CY]), b = projA.invert([W / 2 + 50, CY]);
    if (!a || !b || a.some(isNaN) || b.some(isNaN)) return;
    const kmPx = Od.distance({ lat: a[1], lon: a[0] }, { lat: b[1], lon: b[0] }) / 100;
    const cible = kmPx * 90;
    const pas = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
    const L = pas.reduce((m, v) => (v <= cible ? v : m), pas[0]);
    const px = L / kmPx, x = 16, y = BAS - 24;
    ctx.fillStyle = '#1f3b3a'; ctx.strokeStyle = '#1f3b3a'; ctx.lineWidth = 1;
    ctx.fillRect(x, y, px / 2, 4); ctx.strokeRect(x + px / 2, y, px / 2, 4);
    ctx.font = '600 11px Jost, sans-serif'; ctx.textBaseline = 'top';
    ctx.fillText('0', x, y + 8); const t = `${Od.nombre(L)} KM`; ctx.fillText(t, x + px - ctx.measureText(t).width, y + 8);
  }

  /* ---------- Données ---------- */
  C.donnees = (voyages, modes = []) => {
    const trajets = [], villes = new Map(), escales = new Map(), visites = new Set(), prevus = new Set(), etapes = new Set(), escVis = new Set();
    const garde = m => !modes.length || modes.includes(m);
    const ajouteVille = (c, prevu) => { const k = Od.cleVille(c); if (!villes.has(k) || !prevu) villes.set(k, c); (prevu ? prevus : visites).add(c.cc); };
    for (const v of voyages) {
      const prevu = v.statut === 'prevu';
      v.trajets.forEach((t, i) => {
        const segs = Od.segmentsTrajet(v, i).filter(s => garde(s.mode));
        if (!segs.length) return;
        segs.forEach(s => trajets.push({ mode: s.mode, prevu, points: [s.de, s.a] }));
        ajouteVille(v.etapes[i], prevu); ajouteVille(v.etapes[i + 1], prevu); etapes.add(Od.cleVille(v.etapes[i])); etapes.add(Od.cleVille(v.etapes[i + 1]));
        (t.escales || []).forEach(e => { if (e.compte) { ajouteVille(e.ville, prevu); escVis.add(Od.cleVille(e.ville)); } else escales.set(Od.cleVille(e.ville), e.ville); });
      });
    }
    for (const c of visites) prevus.delete(c);
    for (const c of villes.keys()) escales.delete(c);
    // étapes d'abord, triées par nombre d'apparitions (les plus fréquentes gardent leur étiquette)
    const freq = {};
    voyages.forEach(v => v.etapes.forEach(e => { const c = Od.cleVille(e); freq[c] = (freq[c] || 0) + 1; }));
    D.villes = [...villes.values()].sort((a, b) => (freq[Od.cleVille(b)] || 0) - (freq[Od.cleVille(a)] || 0));
    for (const k of etapes) escVis.delete(k);
    D.escVis = escVis;
    D.escales = [...escales.values()]; D.trajets = trajets; D.visites = visites; D.prevus = prevus; D.cleFc = '';
    villesVoyages = D.villes;
    dessiner();
  };

  /* ---------- Vues, zoom, animations ---------- */
  C.vue = () => vue;
  C.setVue = v => { vue = v; arreterInertie(); if (v === 'atlas' && !atlasInit) { atlasInit = true; C.recentrer(true); } dessiner(); };

  let anim = null;
  function animer(versG, versA, duree = 650) {
    arreterInertie();
    if (anim) cancelAnimationFrame(anim.id);
    const r0 = rot.slice(), z0 = z, k0 = k, tx0 = tx, ty0 = ty, t0 = performance.now();
    const interp = versG && versG.rot ? d3g.geoInterpolate([-r0[0], -r0[1]], [-versG.rot[0], -versG.rot[1]]) : null;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pas = now => {
      enMouvement();
      let t = reduit ? 1 : Math.min(1, (now - t0) / duree); const e = 1 - Math.pow(1 - t, 3);
      if (versG) { if (interp) { const c = interp(e); rot = [-c[0], -c[1]]; } if (versG.z) z = z0 * Math.pow(versG.z / z0, e); }
      if (versA) { if (versA.k) k = k0 * Math.pow(versA.k / k0, e); if (versA.tx != null) { tx = tx0 + (versA.tx - tx0) * e; ty = ty0 + (versA.ty - ty0) * e; } }
      rendu();
      if (t < 1) anim.id = requestAnimationFrame(pas); else anim = null;
    };
    anim = { id: requestAnimationFrame(pas) };
  }

  C.zoomer = f => {
    if (vue === 'globe') animer({ z: clamp(z * f, 1, ZMAX_G) }, null, 300);
    else {
      const nk = clamp(k * f, kMin, KMAX), r = nk / k, sv = [k, tx, ty];
      k = nk; tx *= r; ty *= r; borner(); const b = { k, tx, ty }; [k, tx, ty] = sv;
      animer(null, b, 300);
    }
  };

  function cadrage(points, immediat) {
    if (!points.length) points = [{ lat: 41.65, lon: -0.88 }];
    const mp = { type: 'MultiPoint', coordinates: points.map(v => [v.lon, v.lat]) };
    const c = d3g.geoCentroid(mp);
    const ecart = Math.max(0.05, ...points.map(v => d3g.geoDistance([v.lon, v.lat], c)));
    const zG = clamp(0.92 / Math.sin(Math.min(Math.PI / 2, ecart * 1.25)), 1, 6);
    // atlas : boîte des points projetés au zoom 1
    projA.scale(sA0).translate([W / 2, CY]);
    const xy = points.map(v => projA([v.lon, v.lat]));
    const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
    const bw = Math.max(30, Math.max(...xs) - Math.min(...xs)), bh = Math.max(30, Math.max(...ys) - Math.min(...ys));
    const nk = clamp(Math.min((W * 0.72) / bw, ((BAS - HAUT) * 0.7) / bh), kMin, Math.max(kMin, 10));
    const mx = (Math.max(...xs) + Math.min(...xs)) / 2 - W / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2 - CY;
    const cible = { k: nk, tx: -mx * nk, ty: -my * nk };
    const cibleG = { rot: [-c[0], -c[1]], z: zG };
    if (immediat) { rot = cibleG.rot; z = cibleG.z; k = cible.k; tx = cible.tx; ty = cible.ty; borner(); dessiner(); }
    else if (vue === 'globe') animer(cibleG, null);
    else { const sv = [k, tx, ty]; k = cible.k; tx = cible.tx; ty = cible.ty; borner(); const b = { k, tx, ty }; [k, tx, ty] = sv; animer(null, b); }
  }
  C.recentrer = immediat => cadrage(villesVoyages, immediat);
  C.cibler = voyage => {
    const pts = [];
    voyage.trajets.forEach((t, i) => pts.push(...Od.pointsTrajet(voyage, i)));
    cadrage(pts.length ? pts : voyage.etapes);
  };
  C.ciblerPoints = pts => cadrage(pts);

  function borner() {
    if (vue !== 'atlas' && !atlasInit) return;
    projA.scale(sA0 * k).translate([W / 2 + tx, CY + ty]);
    const [[x0, y0], [x1, y1]] = d3g.geoPath(projA).bounds(sphere);
    const mw = (x1 - x0), mh = (y1 - y0);
    if (mw <= W) tx += W / 2 - (x0 + x1) / 2; else { if (x0 > 0) tx -= x0; if (x1 < W) tx += W - x1; }
    if (mh <= H) ty += CY - (y0 + y1) / 2; else { if (y0 > 0) ty -= y0; if (y1 < H) ty += H - y1; }
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Gestes ---------- */
  const ptrs = new Map();
  let geste = null, inertie = null, dernierTap = 0, tapTimer = 0;
  function arreterInertie() { if (inertie) { cancelAnimationFrame(inertie); inertie = null; } }
  function degParPx() { return 180 / (Math.PI * projG.scale()); }

  function zoomAutour(f, x, y) {
    enMouvement();
    if (vue === 'globe') { z = clamp(z * f, 1, ZMAX_G); return; }
    const nk = clamp(k * f, kMin, KMAX), r = nk / k;
    // garde le point (x, y) fixe
    tx = (tx - (x - W / 2)) * r + (x - W / 2);
    ty = (ty - (y - CY)) * r + (y - CY);
    k = nk; borner();
  }
  function deplacer(dx, dy) {
    enMouvement();
    if (vue === 'globe') {
      const d = degParPx();
      rot[0] += dx * d; rot[1] = clamp(rot[1] - dy * d, -88, 88);
    } else { tx += dx; ty += dy; borner(); }
  }

  function pos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onDown(e) {
    cv.setPointerCapture(e.pointerId);
    arreterInertie(); if (anim) { cancelAnimationFrame(anim.id); anim = null; }
    ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 1) geste = { t0: performance.now(), p0: pos(e), bouge: 0, vit: [0, 0], tPrec: performance.now(), pPrec: pos(e) };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; geste = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bouge: 99 }; }
  }
  function onMove(e) {
    if (!ptrs.has(e.pointerId) || !geste) return;
    const p = pos(e), prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, p);
    if (ptrs.size === 1 && !geste.pinch) {
      const dx = p[0] - prev[0], dy = p[1] - prev[1];
      geste.bouge += Math.abs(dx) + Math.abs(dy);
      if (geste.bouge > 6) {
        deplacer(dx, dy);
        const now = performance.now(), dt = Math.max(1, now - geste.tPrec);
        geste.vit = [dx / dt * 16, dy / dt * 16]; geste.tPrec = now;
        dessiner();
      }
    } else if (ptrs.size === 2 && geste.pinch) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      zoomAutour(d / geste.pinch, mid[0], mid[1]);
      deplacer(mid[0] - geste.mid[0], mid[1] - geste.mid[1]);
      geste.pinch = d; geste.mid = mid; dessiner();
    }
  }
  function onUp(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (!geste) return;
    if (geste.pinch) { if (ptrs.size === 1) { const p = [...ptrs.values()][0]; geste = { t0: 0, p0: p, bouge: 99, vit: [0, 0], tPrec: performance.now() }; } else geste = null; return; }
    if (ptrs.size) return;
    const g = geste; geste = null;
    const dur = performance.now() - g.t0;
    if (g.bouge <= 6 && dur < 350) {
      const p = pos(e), now = performance.now();
      if (now - dernierTap < 300) { clearTimeout(tapTimer); dernierTap = 0; doubleTap(p); }
      else { dernierTap = now; tapTimer = setTimeout(() => tap(p), 260); }
      return;
    }
    // inertie
    if (performance.now() - g.tPrec < 80 && Math.hypot(...g.vit) > 0.8 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let [vx, vy] = g.vit;
      const pas = () => { vx *= 0.93; vy *= 0.93; deplacer(vx, vy); rendu(); inertie = Math.hypot(vx, vy) > 0.15 ? requestAnimationFrame(pas) : null; };
      inertie = requestAnimationFrame(pas);
    }
  }
  function onWheel(e) {
    e.preventDefault();
    const [x, y] = pos(e);
    zoomAutour(Math.exp(-e.deltaY * 0.0015), x, y); dessiner();
  }
  function doubleTap([x, y]) {
    if (vue === 'globe') {
      const c = projG.invert([x, y]);
      const dansDisque = Math.hypot(x - W / 2, y - CY) <= projG.scale();
      animer({ rot: dansDisque && c ? [-c[0], -c[1]] : null, z: clamp(z * 2, 1, ZMAX_G) }, null, 400);
    } else {
      const nk = clamp(k * 2, kMin, KMAX), r = nk / k;
      const ntx = (tx - (x - W / 2)) * r, nty = (ty - (y - CY)) * r;
      const sv = [k, tx, ty]; k = nk; tx = ntx; ty = nty; borner(); const b = { k, tx, ty }; [k, tx, ty] = sv;
      animer(null, b, 400);
    }
  }
  function tap([x, y]) {
    const P = proj();
    if (choix) {
      if (vue === 'globe' && Math.hypot(x - W / 2, y - CY) > projG.scale()) return;
      const c = P.invert([x, y]); if (!c || isNaN(c[0])) return;
      choix.p = { lon: c[0], lat: c[1] }; dessiner(); return choix.cb(choix.p);
    }
    const centre = [-rot[0], -rot[1]];
    let meilleur = null, dmin = 20;
    for (const v of [...D.villes, ...D.escales]) {
      if (vue === 'globe' && d3g.geoDistance([v.lon, v.lat], centre) > Math.PI / 2) continue;
      const [px, py] = P([v.lon, v.lat]); const d = Math.hypot(px - x, py - y);
      if (d < dmin) { dmin = d; meilleur = v; }
    }
    if (meilleur) return rappels.ville && rappels.ville(meilleur);
    if (vue === 'globe' && Math.hypot(x - W / 2, y - CY) > projG.scale()) return;
    const c = P.invert([x, y]);
    if (!c || isNaN(c[0])) return;
    const o = (monde['50m'] || monde['110m']).terres.find(o => d3g.geoDistance(o.ctr, c) <= o.ray + .001 && d3g.geoContains(o.geom, c));
    if (o && rappels.pays) rappels.pays(o.c, o.n);
  }

  /* ---------- Taille ---------- */
  function taille() {
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ancienW = W;
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const lw = Math.round(W * dpr), lh = Math.round(H * dpr);
    if (cv.width !== lw || cv.height !== lh) { cv.width = lw; cv.height = lh; }
    const E = cv.parentNode, boite = e => { const b = e.getBoundingClientRect(); return [b.left - r.left, b.top - r.top, b.right - r.left, b.bottom - r.top]; };
    const z0 = boite(E.querySelector('.zone-carte')); HAUT = z0[1]; BAS = z0[3]; CY = (HAUT + BAS) / 2;
    obstacles = [...E.querySelectorAll('.btn-rond, .entete h1, .entete .sous, .bas-carte, .alerte-valise')].map(boite).filter(b => b[2] > b[0]);
    // échelle de base de l'atlas : monde entier dans la largeur
    const t = d3g.geoNaturalEarth1().fitWidth(W, sphere);
    sA0 = t.scale();
    const hb = d3g.geoPath(t).bounds(sphere);
    kMin = Math.max(1, H / (hb[1][1] - hb[0][1]));
    if (k < kMin) k = kMin;
    if (ancienW && ancienW !== W) borner();
    dessiner();
  }

  C.init = async (canvas, cb) => {
    cv = canvas; ctx = cv.getContext('2d'); rappels = cb || {};
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); geste = null; });
    cv.addEventListener('wheel', onWheel, { passive: false });
    new ResizeObserver(taille).observe(cv);
    await chargerMonde('110m');
    taille();
  };
  C.taille = taille;
  C.allerA = p => { // au plus près, pour poser un lieu
    if (vue === 'globe') return animer({ rot: [-p.lon, -p.lat], z: 12 }, null);
    projA.scale(sA0).translate([W / 2, CY]); const [x, y] = projA([p.lon, p.lat]), sv = [k, tx, ty];
    k = 20; tx = -(x - W / 2) * k; ty = -(y - CY) * k; borner(); const b = { k, tx, ty }; [k, tx, ty] = sv; animer(null, b);
  };
})();
