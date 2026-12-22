/* Odyssée — billets en plein écran (photos et PDF), zoom à deux doigts, et ajout de fichiers */
'use strict';
(() => {
  const { ico } = Od;
  const V = Od.Vue = {};
  const MAX_PDF = 20 * 1048576;

  /* ---------- Fichiers : photo réduite (octets JPEG) ou PDF gardé tel quel ({ type, octets, nom }) ---------- */
  const estPdf = x => !!(x && x.type === 'application/pdf');
  V.lireFichier = async f => {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      if (f.size > MAX_PDF) throw new Error('PDF trop lourd (20 Mo au maximum)');
      const octets = new Uint8Array(await f.arrayBuffer());
      const doc = await ouvrirPdf(octets).catch(e => { throw new Error(/password/i.test(e && e.name) ? 'PDF protégé par un mot de passe : enregistre-le sans mot de passe, ou ajoute une capture' : 'PDF illisible'); });
      doc.loadingTask.destroy();
      return { type: 'application/pdf', octets, nom: f.name };
    }
    let img; try { img = await createImageBitmap(f); } catch { throw new Error('Image illisible'); }
    const r = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
    return new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85))).arrayBuffer());
  };
  let lib = null;
  async function ouvrirPdf(octets) {
    if (!lib) lib = import(new URL('./lib/pdf.min.js', document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', document.baseURI).href; return m; });
    lib.catch(() => { lib = null; });
    return (await lib).getDocument({ data: octets.slice(), isEvalSupported: false }).promise; // copie : la lecture vide le tableau d'origine
  }
  async function pagePdf(doc, n, largeur) {
    const p = await doc.getPage(n), v = p.getViewport({ scale: largeur / p.getViewport({ scale: 1 }).width });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; return c;
  }

  /* ---------- Vignettes ---------- */
  V.vignettes = async (ids, cible, retirer) => {
    for (const [k, id] of ids.entries()) {
      const o = await Od.lire('photo:' + id); if (!o) continue;
      const f = document.createElement('div'); f.className = 'vignette';
      const b = document.createElement('button'); b.className = 'vig-ouvre'; b.setAttribute('aria-label', estPdf(o) ? `Ouvrir ${o.nom || 'le PDF'}` : 'Ouvrir la photo');
      if (estPdf(o)) { b.innerHTML = ico('document'); const s = document.createElement('small'); s.textContent = o.nom || 'PDF'; b.append(s); }
      else { const im = document.createElement('img'), u = URL.createObjectURL(new Blob([o], { type: 'image/jpeg' })); im.onload = () => URL.revokeObjectURL(u); im.src = u; im.alt = ''; b.append(im); }
      b.onclick = () => V.ouvrir(ids, k);
      f.append(b);
      if (retirer) { const x = document.createElement('button'); x.className = 'mini vig-x'; x.innerHTML = ico('x'); x.setAttribute('aria-label', 'Retirer'); x.onclick = () => retirer(id, f); f.append(x); }
      cible.append(f);
    }
  };

  /* ---------- Plein écran ---------- */
  let el = null, propre = [];
  V.fermer = () => { if (!el) return false; el.remove(); el = null; propre.forEach(f => f()); propre = []; return true; };
  V.ouvrir = async (ids, depart = 0) => {
    V.fermer();
    const moi = el = document.createElement('div'); el.className = 'visionneuse'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Billet en plein écran');
    el.innerHTML = `<div class="vue-zone"><div class="vue-page"><p>Ouverture…</p></div></div><button class="btn-rond vue-x" aria-label="Fermer">${ico('x')}</button><div class="vue-bas" hidden><button class="btn-rond" data-p="-1" aria-label="Page précédente">${ico('precedent')}</button><span class="num"></span><button class="btn-rond" data-p="1" aria-label="Page suivante">${ico('suivant')}</button></div>`;
    document.body.append(el);
    el.querySelector('.vue-x').onclick = V.fermer;
    const zone = el.querySelector('.vue-zone'), page = el.querySelector('.vue-page');
    // liste des pages : une par photo, une par page de PDF
    const pages = []; let debut = 0;
    for (const [k, id] of ids.entries()) {
      const o = await Od.lire('photo:' + id); if (el !== moi) return; if (!o) continue;
      if (k === depart) debut = pages.length;
      if (estPdf(o)) {
        try { const doc = await ouvrirPdf(o.octets); propre.push(() => doc.loadingTask.destroy()); for (let n = 1; n <= doc.numPages; n++) pages.push(() => pagePdf(doc, n, Math.min(2400, innerWidth * Math.min(3, devicePixelRatio || 1) * 1.6))); }
        catch { pages.push(async () => { const p = document.createElement('p'); p.textContent = 'Ce PDF ne s’ouvre pas.'; return p; }); }
      } else pages.push(async () => { const im = new Image(), u = URL.createObjectURL(new Blob([o], { type: 'image/jpeg' })); propre.push(() => URL.revokeObjectURL(u)); im.src = u; im.alt = 'Billet'; await im.decode().catch(() => {}); return im; });
      if (el !== moi) { V.fermer(); return; }
    }
    if (!pages.length) { page.innerHTML = '<p>Fichier introuvable.</p>'; return; }
    let i = debut, z = 1, x = 0, y = 0;
    const poser = () => {
      const w = zone.clientWidth, h = zone.clientHeight, pw = page.offsetWidth * z, ph = page.offsetHeight * z;
      x = pw <= w ? (w - pw) / 2 : Math.min(0, Math.max(w - pw, x)); y = ph <= h ? (h - ph) / 2 : Math.min(0, Math.max(h - ph, y));
      page.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    };
    const zoomer = (f, cx, cy) => { const n = Math.max(1, Math.min(6, z * f)); x = cx - (cx - x) * n / z; y = cy - (cy - y) * n / z; z = n; poser(); };
    const montrer = async n => {
      i = n; const e = await pages[n](); if (el !== moi || i !== n) return;
      page.replaceChildren(e); z = 1; x = y = 0;
      // toute la page visible au départ
      const r = (e.naturalWidth || e.width || 1) / (e.naturalHeight || e.height || 1), w = Math.min(zone.clientWidth, zone.clientHeight * r);
      if (e.tagName !== 'P') { e.style.width = w + 'px'; e.style.height = w / r + 'px'; }
      poser();
      const b = el.querySelector('.vue-bas'); b.hidden = pages.length < 2; b.querySelector('span').textContent = `${n + 1} / ${pages.length}`;
      b.querySelector('[data-p="-1"]').disabled = n === 0; b.querySelector('[data-p="1"]').disabled = n === pages.length - 1;
    };
    el.querySelector('.vue-bas').onclick = e => { const b = e.target.closest('[data-p]'); if (b) montrer(i + +b.dataset.p); };
    const pts = new Map(); let pince = 0, tap = 0, bouge = 0;
    const pos = e => { const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    zone.onpointerdown = e => { zone.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); const [p, q] = [...pts.values()]; pince = q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0; if (pts.size === 1) bouge = 0; };
    zone.onpointermove = e => {
      if (!pts.has(e.pointerId)) return;
      const a = pts.get(e.pointerId), b = pos(e); pts.set(e.pointerId, b);
      bouge += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (pts.size === 1) { x += b[0] - a[0]; y += b[1] - a[1]; poser(); }
      else { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pince) zoomer(d / pince, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); pince = d; bouge = 99; }
    };
    zone.onpointerup = zone.onpointercancel = e => {
      pts.delete(e.pointerId); pince = 0;
      if (pts.size || bouge > 10 || e.type === 'pointercancel') return;
      const t = performance.now(), [cx, cy] = pos(e);
      if (t - tap < 320) { tap = 0; zoomer(z > 1.2 ? 1 / z : 2.5, cx, cy); } else tap = t;
    };
    zone.onwheel = e => { e.preventDefault(); zoomer(Math.exp(-e.deltaY * .002), ...pos(e)); };
    addEventListener('resize', poser); propre.push(() => removeEventListener('resize', poser));
    await montrer(debut);
  };
})();
