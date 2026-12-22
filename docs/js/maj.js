/* Odyssée — mises à jour
   - APK : mise à jour « en direct » de l'appli web embarquée (plugin LiveUpdate) : le paquet web
     est téléchargé depuis GitHub et appliqué sans réinstaller l'APK. Un nouvel APK n'est demandé
     que si version.json l'exige (champ « natif » = build APK minimal).
   - Web : version.json + rechargement par le service worker. */
'use strict';
(() => {
  const { esc, ico } = Od;
  const ui = Od.ui;
  const DEPOT = 'ChrisSorbadere/Odyssee';
  // fichier de version lu directement dans le dépôt : ne dépend pas du réglage GitHub Pages
  const VERSION_DEPOT = `https://raw.githubusercontent.com/${DEPOT}/main/docs/version.json`;
  const M = Od.Maj = {};
  const natif = Od.natif;
  const LU = () => Od.plugin('LiveUpdate');

  // « prêt » seulement si l'appli a vraiment démarré : sinon, retour automatique à la version précédente
  const ESSAI = 'odyssee_maj_essai';
  const essai = { lire: () => { try { return localStorage.getItem(ESSAI); } catch { return null; } }, noter: v => { try { v ? localStorage.setItem(ESSAI, v) : localStorage.removeItem(ESSAI); } catch {} } };
  Od.demarre.then(ok => { if (ok && natif()) { try { LU().ready().catch(() => {}); } catch {} } });

  const plusRecente = (a, b) => {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  };

  async function buildInstalle() {
    try { const i = await Od.plugin('App').getInfo(); return +i.build || 0; } catch { return 0; }
  }
  async function versionPubliee() {
    const r = await fetch(natif() ? VERSION_DEPOT : './version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('site injoignable (' + r.status + ')');
    const j = await r.json();
    return { version: String(j.version), natif: +j.natif || 0 };
  }
  async function dernierApk() {
    const r = await fetch(`https://api.github.com/repos/${DEPOT}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('GitHub ne répond pas (' + r.status + ')');
    const j = await r.json();
    const m = /^v([\d.]+)-b(\d+)$/.exec(j.tag_name || ''), apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
    if (!m || !apk) throw new Error('version publiée illisible');
    return { version: m[1], build: +m[2], url: apk.browser_download_url, taille: apk.size };
  }

  /** { type: 'aucune' | 'web' | 'paquet' | 'apk', ... } */
  async function chercher() {
    const pub = await versionPubliee();
    if (!natif()) return plusRecente(pub.version, Od.VERSION) ? { type: 'web', version: pub.version } : { type: 'aucune' };
    const build = await buildInstalle();
    if (build < pub.natif) { const a = await dernierApk(); return { type: 'apk', ...a, buildIci: build }; }
    if (plusRecente(pub.version, Od.VERSION)) return { type: 'paquet', version: pub.version, url: `https://github.com/${DEPOT}/releases/download/web-v${pub.version}/odyssee-web-${pub.version}.zip` };
    return { type: 'aucune' };
  }

  /* ---------- Mise à jour en direct (APK) ---------- */
  const prets = new Set();
  async function preparerPaquet(r) {
    if (prets.has(r.version)) return;
    try { await LU().downloadBundle({ url: r.url, bundleId: r.version }); }
    catch (e) { if (!/exist/i.test(String(e && e.message))) throw e; } // déjà téléchargé
    await LU().setNextBundle({ bundleId: r.version });
    prets.add(r.version);
  }
  const redemarrer = v => { essai.noter(v); LU().reload(); };
  if (essai.lire() === Od.VERSION) essai.noter(null);
  async function installerPaquet(r) {
    ui.toast('Téléchargement de la version ' + r.version + '…');
    try { await preparerPaquet(r); ui.toast('Redémarrage…'); setTimeout(() => redemarrer(r.version), 400); }
    catch (e) { ui.toast('Mise à jour impossible : ' + (e.message || e)); }
  }

  /* ---------- Fenêtres ---------- */
  function proposer(r) {
    if (r.type === 'paquet') {
      ui.ouvrir({
        titre: 'Mise à jour disponible',
        corps: `<div class="statut"><i style="background:#f4c46b"></i>Version ${esc(r.version)}</div>
          <p class="ligne-info">Version actuelle : ${esc(Od.VERSION)}. La mise à jour se fait dans l’appli, en quelques secondes, sans rien réinstaller. Tes voyages et tes notes sont conservés.</p>`,
        pied: `<button class="bouton ligne" id="mj-plus-tard">Plus tard</button><button class="bouton plein" id="mj-ok">Mettre à jour</button>`
      });
      document.getElementById('mj-ok').onclick = () => { ui.fermer(); installerPaquet(r); };
    } else if (r.type === 'apk') {
      const mo = r.taille ? ` · ${(r.taille / 1048576).toFixed(1).replace('.', ',')} Mo` : '';
      ui.ouvrir({
        titre: 'Nouvelle version à installer',
        corps: `<div class="statut"><i style="background:#f4c46b"></i>Version ${esc(r.version)} (build ${r.build})${mo}</div>
          <p class="ligne-info">Cette version change la partie Android de l’appli : il faut installer le fichier une fois. Ouvre-le depuis la notification de téléchargement puis touche « Mettre à jour ».</p>
          <p class="ligne-info"><b>Ne désinstalle pas l’appli avant</b> : la désinstallation efface tes voyages et tes notes. Si l’installation reste bloquée, redémarre le téléphone et relance-la.</p>`,
        pied: `<button class="bouton ligne" id="mj-plus-tard">Plus tard</button><button class="bouton plein" id="mj-ok">Télécharger</button>`
      });
      document.getElementById('mj-ok').onclick = () => { ui.fermer(); Od.ouvrirExterne(r.url); };
    } else {
      ui.ouvrir({
        titre: 'Mise à jour disponible',
        corps: `<div class="statut"><i style="background:#f4c46b"></i>Version ${esc(r.version)}</div><p class="ligne-info">L’appli va se recharger avec la nouvelle version. Tes voyages et tes notes sont conservés.</p>`,
        pied: `<button class="bouton ligne" id="mj-plus-tard">Plus tard</button><button class="bouton plein" id="mj-ok">Mettre à jour</button>`
      });
      document.getElementById('mj-ok').onclick = rechargerWeb;
    }
    document.getElementById('mj-plus-tard').onclick = ui.fermer;
  }

  async function rechargerWeb() {
    ui.fermer(); ui.toast('Mise à jour en cours…');
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (!reg) return location.reload();
    let fait = false;
    const go = () => { if (!fait) { fait = true; location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', go);
    try { await reg.update(); } catch {}
    setTimeout(go, reg.installing ? 60000 : 4000); // réseau lent : on laisse le temps au téléchargement
  }

  /** Bouton « Rechercher une mise à jour » */
  M.verifier = async bouton => {
    if (!navigator.onLine) return ui.toast('Pas de connexion : réessaie quand tu seras en ligne');
    if (bouton) { bouton.disabled = true; bouton.dataset.txt = bouton.innerHTML; bouton.textContent = 'Recherche…'; }
    try {
      const r = await chercher();
      if (r.type === 'aucune') { ui.toast(`Tu as la dernière version (${Od.VERSION})`); masquerBandeau(); }
      else proposer(r);
    } catch (e) {
      ui.toast('Recherche impossible : ' + e.message);
    } finally {
      if (bouton) { bouton.disabled = false; bouton.innerHTML = bouton.dataset.txt; }
    }
  };

  /* ---------- Recherche automatique : au démarrage et à chaque retour dans l'appli ---------- */
  // Si rien n'a été touché depuis l'ouverture, la mise à jour s'applique tout de suite ; sinon, bandeau (tous les onglets).
  const INTERVALLE = 3600000; // au plus une recherche par heure au retour dans l'appli
  let derniere = 0, enCours = false;
  M._touche = false;
  const marquer = () => { M._touche = true; };
  ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, marquer, { capture: true, passive: true }));
  function bandeau(txt, action, clic) {
    let b = document.getElementById('bandeau-maj');
    if (!b) { b = document.createElement('button'); b.id = 'bandeau-maj'; b.className = 'bandeau-maj'; document.body.appendChild(b); }
    b.innerHTML = `${ico('etoile')}<span>${esc(txt)}</span><b>${esc(action)}</b>`;
    b.onclick = clic;
  }
  function masquerBandeau() { const b = document.getElementById('bandeau-maj'); if (b) b.remove(); }
  M.auto = async ({ force = false } = {}) => {
    if (enCours || !navigator.onLine || (!force && Date.now() - derniere < INTERVALLE)) return 'ignoree';
    enCours = true; derniere = Date.now();
    try {
      const r = await chercher();
      if (r.type === 'aucune') { masquerBandeau(); return 'aucune'; }
      if (r.type === 'paquet') {
        if (essai.lire() === r.version) return 'refusee'; // déjà essayée, elle n'a pas démarré : seulement par le bouton
        await preparerPaquet(r); // téléchargée en arrière-plan
        const proposerRedemarrage = () => bandeau(`Version ${r.version} prête`, 'Redémarrer', () => redemarrer(r.version));
        if (!M._touche && !ui.ouverte()) {
          ui.toast(`Mise à jour vers la version ${r.version}…`);
          await new Promise(o => setTimeout(o, 900));
          if (!M._touche && !ui.ouverte()) { redemarrer(r.version); return 'appliquee'; } // rien touché entre-temps
        }
        proposerRedemarrage();
        return 'bandeau';
      }
      if (r.type === 'web' && !M._touche && !ui.ouverte()) { rechargerWeb(); return 'appliquee'; }
      bandeau(`Version ${r.version} disponible`, r.type === 'web' ? 'Mettre à jour' : 'Installer', () => proposer(r));
      return 'bandeau';
    } catch { return 'erreur'; } finally { enCours = false; }
  };
  const auRetour = () => { M._touche = false; setTimeout(() => M.auto(), 1500); };
  if (natif()) { try { Od.plugin('App').addListener('appStateChange', e => { if (e && e.isActive) auRetour(); }); } catch {} }
  else document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auRetour(); });
  addEventListener('online', () => M.auto());
  setTimeout(() => M.auto({ force: true }), 4000);
})();
