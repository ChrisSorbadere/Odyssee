/* Odyssée — recherche de mise à jour (APK : dernière version publiée sur GitHub ; web : version.json) */
'use strict';
(() => {
  const { esc, ico } = Od;
  const ui = Od.ui;
  const DEPOT = 'ChrisSorbadere/Odyssee';
  const M = Od.Maj = {};
  const natif = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const CLE = 'od_maj_derniere_verif';

  const plusRecente = (a, b) => {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  };

  async function installee() {
    if (natif() && Capacitor.Plugins && Capacitor.Plugins.App) {
      try { const i = await Capacitor.Plugins.App.getInfo(); return { version: i.version, build: +i.build || 0 }; } catch {}
    }
    return { version: Od.VERSION, build: 0 };
  }
  async function disponible() {
    if (natif()) {
      const r = await fetch(`https://api.github.com/repos/${DEPOT}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!r.ok) throw new Error('GitHub ne répond pas (' + r.status + ')');
      const j = await r.json();
      const m = /^v([\d.]+)-b(\d+)$/.exec(j.tag_name || '');
      const apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
      if (!m || !apk) throw new Error('version publiée illisible');
      return { version: m[1], build: +m[2], url: apk.browser_download_url, taille: apk.size };
    }
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('site injoignable');
    const j = await r.json();
    return { version: j.version, build: 0 };
  }

  /** Renvoie { maj: bool, ici, dispo } */
  async function comparer() {
    const [ici, dispo] = await Promise.all([installee(), disponible()]);
    const maj = natif() ? dispo.build > ici.build : plusRecente(dispo.version, ici.version);
    try { localStorage.setItem(CLE, String(Date.now())); } catch {}
    return { maj, ici, dispo };
  }

  function proposer({ ici, dispo }) {
    const mo = dispo.taille ? ` · ${(dispo.taille / 1048576).toFixed(1).replace('.', ',')} Mo` : '';
    ui.ouvrir({
      titre: 'Mise à jour disponible',
      corps: `<div class="statut"><i style="background:#f4c46b"></i>Version ${esc(dispo.version)}${natif() ? ` (build ${dispo.build})` : ''}${mo}</div>
        <p class="ligne-info">Version installée : ${esc(ici.version)}${natif() && ici.build ? ` (build ${ici.build})` : ''}.</p>
        ${natif()
          ? `<p class="ligne-info">Le fichier se télécharge dans Chrome. Ouvre-le depuis la notification de téléchargement, puis touche « Mettre à jour ». Tes voyages et tes notes sont conservés.</p>`
          : `<p class="ligne-info">L’appli va se recharger avec la nouvelle version. Tes voyages et tes notes sont conservés.</p>`}`,
      pied: `<button class="bouton ligne" id="mj-plus-tard">Plus tard</button><button class="bouton plein" id="mj-ok">${natif() ? 'Télécharger' : 'Mettre à jour'}</button>`
    });
    document.getElementById('mj-plus-tard').onclick = ui.fermer;
    document.getElementById('mj-ok').onclick = () => {
      if (natif()) { ui.fermer(); Od.ouvrirExterne(dispo.url); }
      else rechargerWeb();
    };
  }

  async function rechargerWeb() {
    ui.fermer(); ui.toast('Mise à jour en cours…');
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (!reg) return location.reload();
    let fait = false;
    const go = () => { if (!fait) { fait = true; location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', go);
    try { await reg.update(); } catch {}
    setTimeout(go, 4000);
  }

  /** Vérification demandée par l'utilisateur */
  M.verifier = async bouton => {
    if (!navigator.onLine) return ui.toast('Pas de connexion : réessaie quand tu seras en ligne');
    if (bouton) { bouton.disabled = true; bouton.dataset.txt = bouton.innerHTML; bouton.textContent = 'Recherche…'; }
    try {
      const r = await comparer();
      if (r.maj) proposer(r);
      else ui.toast(`Tu as la dernière version (${r.ici.version})`);
      masquerBandeau(!r.maj);
    } catch (e) {
      ui.toast('Recherche impossible : ' + e.message);
    } finally {
      if (bouton) { bouton.disabled = false; bouton.innerHTML = bouton.dataset.txt; }
    }
  };

  /* ---------- Vérification discrète au démarrage ---------- */
  function bandeau(r) {
    let b = document.getElementById('bandeau-maj');
    if (!b) {
      b = document.createElement('button'); b.id = 'bandeau-maj'; b.className = 'bandeau-maj';
      document.getElementById('e-carte').prepend(b);
    }
    b.innerHTML = `${ico('etoile')}<span>Version ${esc(r.dispo.version)} disponible</span><b>Installer</b>`;
    b.onclick = () => proposer(r);
  }
  function masquerBandeau(oui) { const b = document.getElementById('bandeau-maj'); if (b && oui) b.remove(); }
  setTimeout(async () => {
    if (!navigator.onLine) return;
    try { const r = await comparer(); if (r.maj) bandeau(r); } catch {}
  }, 4000);
})();
