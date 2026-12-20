/* Odyssée — réglages et sauvegarde chiffrée */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const R = Od.Reglages = {};
  const K = () => Od.crypto;

  /* ---------- Sauvegarde : tout le contenu de l'appli, chiffré avec un mot de passe ---------- */
  // les octets (photos et coffre déjà chiffrés) sont convertis en base64 pour le JSON
  const versJson = v => JSON.stringify(v, (k, x) => (x instanceof Uint8Array ? { __u8: K().b64(x) } : x));
  const depuisJson = t => JSON.parse(t, (k, x) => (x && typeof x === 'object' && typeof x.__u8 === 'string' ? K().deB64(x.__u8) : x));

  async function fabriquer(mdp) {
    const entrees = await Od.lireTout();
    const sel = K().alea(16), cle = await K().cle(mdp, sel);
    const b = await K().chiffrer(cle, new TextEncoder().encode(versJson({ version: Od.VERSION, date: new Date().toISOString(), entrees })));
    return JSON.stringify({ format: 'odyssee-sauvegarde', v: 1, iter: 310000, sel: K().b64(sel), iv: K().b64(b.iv), donnees: K().b64(b.ct) });
  }
  async function lire(texte, mdp) {
    let o; try { o = JSON.parse(texte); } catch { throw new Error('Ce fichier n’est pas une sauvegarde Odyssée.'); }
    if (!o || o.format !== 'odyssee-sauvegarde') throw new Error('Ce fichier n’est pas une sauvegarde Odyssée.');
    const cle = await K().cle(mdp, K().deB64(o.sel), o.iter || 310000);
    let clair; try { clair = await K().dechiffrer(cle, { iv: K().deB64(o.iv), ct: K().deB64(o.donnees) }); } catch { throw new Error('Mot de passe incorrect.'); }
    const c = depuisJson(new TextDecoder().decode(clair));
    if (!c || !Array.isArray(c.entrees)) throw new Error('Sauvegarde abîmée.');
    return c;
  }
  async function livrer(nom, texte) {
    if (Od.natif() && !(Od.pluginDispo('Filesystem') && Od.pluginDispo('Share'))) { montrerTexte(texte); return 'texte'; }
    if (Od.natif()) {
      const FS = Od.plugin('Filesystem'), SH = Od.plugin('Share');
      const r = await FS.writeFile({ path: nom, data: texte, directory: 'CACHE', encoding: 'utf8' });
      // Android répond souvent « Share canceled » même quand le fichier a été enregistré (Téléchargements, Drive…)
      try { await SH.share({ title: 'Sauvegarde Odyssée', text: 'Sauvegarde chiffrée d’Odyssée', files: [r.uri], dialogTitle: 'Enregistrer la sauvegarde' }); }
      catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return 'partage-incertain'; throw e; }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' })); a.download = nom;
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  /** APK sans les modules fichiers/partage : la sauvegarde est donnée sous forme de texte à copier */
  function montrerTexte(texte) {
    const ko = Math.ceil(texte.length / 1024);
    ui.ouvrir({
      titre: 'Sauvegarde prête',
      corps: `<p class="ligne-info">Copie ce texte (${ko} Ko) et envoie-le-toi : e-mail, WhatsApp, Google Keep… Pour restaurer, tu colleras ce même texte dans « Restaurer une sauvegarde ». Il est chiffré : sans ton mot de passe, il est illisible.</p>
        <textarea class="saisie zone" id="st-txt" rows="6" readonly>${esc(texte)}</textarea>
        <div class="col-boutons" style="margin-top:10px"><button class="bouton plein" id="st-copier">${ico('copier')}Copier le texte</button>
        ${texte.length < 150000 ? `<button class="bouton ligne" id="st-mail">Envoyer par e-mail</button>` : ''}</div>
        <p class="ligne-info" style="margin-top:12px">Si « Copier » ne marche pas : appui long dans le texte › Tout sélectionner › Copier.</p>`
    });
    $('#st-copier').onclick = async () => {
      const t = $('#st-txt');
      let ok = false;
      try { await navigator.clipboard.writeText(texte); ok = true; } catch {}
      if (!ok) { t.removeAttribute('readonly'); t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch {} t.setAttribute('readonly', ''); }
      ui.toast(ok ? 'Sauvegarde copiée : colle-la dans un e-mail ou un message à toi-même' : 'Copie impossible : sélectionne le texte à la main');
    };
    if ($('#st-mail')) $('#st-mail').onclick = () => { location.href = 'mailto:?subject=' + encodeURIComponent('Sauvegarde Odyssée ' + new Date().toLocaleDateString('fr-FR')) + '&body=' + encodeURIComponent(texte); };
  }

  function exporter() {
    ui.ouvrir({
      titre: 'Exporter une sauvegarde',
      corps: `<p class="ligne-info">Tout est enregistré dans un seul fichier chiffré : voyages, notes, liens, valises, et le coffre (qui reste protégé par son propre mot de passe). Range-le en lieu sûr : Google Drive, e-mail à toi-même…</p>
        <label class="champ"><span>Mot de passe de la sauvegarde</span><input type="password" class="saisie" id="sv-1" autocomplete="new-password"></label>
        <label class="champ"><span>Confirmation</span><input type="password" class="saisie" id="sv-2" autocomplete="new-password"></label>
        <p class="ligne-info">Il sera demandé pour restaurer. Il peut être le même que celui du coffre.</p><div class="erreur" id="sv-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="sv-non">Annuler</button><button class="bouton plein" id="sv-ok">Exporter</button>`
    });
    $('#sv-non').onclick = R.ouvrir;
    $('#sv-ok').onclick = async () => {
      const a = $('#sv-1').value, err = t => ($('#sv-err').textContent = t);
      if (a.length < 6) return err('Au moins 6 caractères.');
      if (a !== $('#sv-2').value) return err('Les deux mots de passe sont différents.');
      const b = $('#sv-ok'); b.disabled = true; b.textContent = 'Préparation…';
      try {
        const txt = await fabriquer(a);
        const j = new Date().toISOString().slice(0, 10);
        const mode = await livrer(`odyssee-sauvegarde-${j}.json`, txt);
        await Od.ecrire('derniere-sauvegarde', Date.now());
        if (mode === 'partage-incertain') { ui.fermer(); ui.toast('Sauvegarde prête (si tu as fermé le partage sans choisir, rien n’a été enregistré)'); }
        else if (mode !== 'texte') { ui.fermer(); ui.toast('Sauvegarde prête'); }
      } catch (e) { b.disabled = false; b.textContent = 'Exporter'; err('Échec : ' + (e.message || e)); }
    };
  }
  function restaurer() {
    ui.ouvrir({
      titre: 'Restaurer une sauvegarde',
      corps: `<p class="ligne-info"><b>Attention</b> : le contenu actuel de l’appli sera remplacé par celui de la sauvegarde.</p>
        <label class="bouton ligne" style="width:100%">${ico('document')}<span id="rs-nom">Choisir le fichier</span><input type="file" id="rs-fic" accept=".json,application/json,*/*" hidden></label>
        <label class="champ" style="margin-top:14px"><span>… ou colle ici le texte de la sauvegarde</span><textarea class="saisie zone" id="rs-txt" rows="3" placeholder="{&quot;format&quot;:&quot;odyssee-sauvegarde&quot;…"></textarea></label>
        <label class="champ"><span>Mot de passe de la sauvegarde</span><input type="password" class="saisie" id="rs-mdp" autocomplete="off"></label>
        <div class="erreur" id="rs-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="rs-non">Annuler</button><button class="bouton danger" id="rs-ok">Restaurer</button>`
    });
    let texte = '';
    $('#rs-fic').onchange = async e => { const f = e.target.files[0]; if (!f) return; texte = await f.text(); $('#rs-nom').textContent = f.name; };
    $('#rs-non').onclick = R.ouvrir;
    $('#rs-ok').onclick = async () => {
      const err = t => ($('#rs-err').textContent = t);
      const colle = $('#rs-txt').value.trim();
      if (colle) texte = colle;
      if (!texte) return err('Choisis le fichier de sauvegarde, ou colle son texte.');
      const b = $('#rs-ok'); b.disabled = true; b.textContent = 'Vérification…';
      try {
        const c = await lire(texte, $('#rs-mdp').value);
        const n = (c.entrees.find(([k]) => k === 'voyages') || [, []])[1].length;
        b.textContent = 'Restauration…';
        await Od.remplacerTout(c.entrees);
        ui.toast(`Sauvegarde du ${new Date(c.date).toLocaleDateString('fr-FR')} restaurée (${n} voyages)`);
        setTimeout(() => location.reload(), 900);
      } catch (e) { b.disabled = false; b.textContent = 'Restaurer'; err(e.message || String(e)); }
    };
  }

  /* ---------- Modèle de valise ---------- */
  function modeleValise() {
    const l = Od.Valise.modele();
    const rendre = () => {
      $('#f-corps').innerHTML = `<p class="ligne-info">Cette liste est copiée dans chaque voyage prévu quand tu touches « Préparer la valise ».</p>
        ${l.map((t, i) => `<div class="va-ligne"><span style="flex:1">${esc(t)}</span><button class="mini" data-mv="${i}" aria-label="Retirer">${ico('x')}</button></div>`).join('')}
        <form class="va-ajout" id="mv-form"><input type="text" class="saisie" placeholder="Ajouter un élément" maxlength="80"><button class="mini" type="submit" aria-label="Ajouter">${ico('plus')}</button></form>
        <button class="lien-ajout" id="mv-defaut">Revenir à la liste d’origine</button>`;
      $('#f-corps').querySelectorAll('[data-mv]').forEach(b => { b.onclick = () => { l.splice(+b.dataset.mv, 1); rendre(); }; });
      $('#mv-form').onsubmit = e => { e.preventDefault(); const t = e.target.querySelector('input').value.trim(); if (t) { l.push(t); rendre(); $('#mv-form input').focus(); } };
      $('#mv-defaut').onclick = () => { l.splice(0, l.length, ...Od.Valise.defaut()); rendre(); };
    };
    ui.ouvrir({ titre: 'Valise de base', corps: '', pleine: true, pied: `<button class="bouton ligne" id="mv-non">Annuler</button><button class="bouton plein" id="mv-ok">Enregistrer</button>` });
    rendre();
    $('#mv-non').onclick = R.ouvrir;
    $('#mv-ok').onclick = async () => { await Od.Valise.majModele(l); ui.toast('Valise de base enregistrée'); R.ouvrir(); };
  }

  /* ---------- Préparatifs de base ---------- */
  function modeleAvant(l = Od.Avant.modele()) {
    const A = Od.Avant, nomSi = si => (A.conditions.find(c => c[0] === (si || '')) || [, ''])[1];
    const enfant = (titre, x, i) => A.editer({
      titre, x, supprimer: i >= 0 ? 'Retirer de la liste' : null, annuler: () => modeleAvant(l),
      retour: r => { if (i < 0) l.push({ ...r, id: 'm' + Od.id() }); else if (r) l[i] = r; else l.splice(i, 1); modeleAvant(l); }
    });
    ui.ouvrir({
      titre: 'Préparatifs de base', pleine: true,
      corps: `<p class="ligne-info">Cette liste est proposée dans chaque voyage prévu, selon la destination. Touche un préparatif pour le modifier ou le retirer.</p>
        ${A.groupes.map(([j, titre]) => { const g = l.map((x, i) => [x, i]).filter(([x]) => +x.j === j); return g.length ? `<div class="section-titre">${titre}</div>${g.map(([x, i]) => `<button class="va-ligne av-base" data-mi="${i}" style="width:100%;text-align:left"><span style="flex:1">${esc(x.t)}${x.si ? `<br><small class="ligne-info">${esc(nomSi(x.si))}</small>` : ''}</span>${ico('crayon')}</button>`).join('')}` : ''; }).join('')}
        <button class="bouton ligne" id="ma-ajout" style="width:100%;margin-top:14px">${ico('plus')}Ajouter un préparatif</button>
        <button class="lien-ajout" id="ma-defaut">Revenir à la liste d’origine</button>`,
      pied: `<button class="bouton ligne" id="ma-non">Annuler</button><button class="bouton plein" id="ma-ok">Enregistrer</button>`
    });
    $('#f-corps').querySelectorAll('[data-mi]').forEach(b => { b.onclick = () => enfant('Modifier le préparatif', l[+b.dataset.mi], +b.dataset.mi); });
    $('#ma-ajout').onclick = () => enfant('Nouveau préparatif', { j: 7 }, -1);
    $('#ma-defaut').onclick = () => modeleAvant(A.defaut());
    $('#ma-non').onclick = R.ouvrir;
    $('#ma-ok').onclick = async () => { await A.majModele(l); ui.toast('Préparatifs de base enregistrés'); R.ouvrir(); };
  }

  /* ---------- Coffre : mot de passe et empreinte ---------- */
  function changerMdp() {
    ui.ouvrir({
      titre: 'Mot de passe du coffre',
      corps: `<label class="champ"><span>Mot de passe actuel</span><input type="password" class="saisie" id="cm-0" autocomplete="current-password"></label>
        <label class="champ"><span>Nouveau mot de passe</span><input type="password" class="saisie" id="cm-1" autocomplete="new-password"></label>
        <label class="champ"><span>Confirmation</span><input type="password" class="saisie" id="cm-2" autocomplete="new-password"></label><div class="erreur" id="cm-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="cm-non">Annuler</button><button class="bouton plein" id="cm-ok">Changer</button>`
    });
    $('#cm-non').onclick = R.ouvrir;
    $('#cm-ok').onclick = async () => {
      const n = $('#cm-1').value, err = t => ($('#cm-err').textContent = t);
      if (n.length < 8) return err('Au moins 8 caractères.');
      if (n !== $('#cm-2').value) return err('Les deux nouveaux mots de passe sont différents.');
      $('#cm-ok').disabled = true; $('#cm-ok').textContent = 'Rechiffrement…';
      if (await Od.Coffre.changerMdp($('#cm-0').value, n)) { ui.toast('Mot de passe changé'); R.ouvrir(); }
      else { $('#cm-ok').disabled = false; $('#cm-ok').textContent = 'Changer'; err('Mot de passe actuel incorrect.'); }
    };
  }
  function activerEmpreinte() {
    ui.ouvrir({
      titre: 'Activer l’empreinte',
      corps: `<label class="champ"><span>Mot de passe du coffre</span><input type="password" class="saisie" id="ae-mdp" autocomplete="current-password"></label><div class="erreur" id="ae-err" role="alert"></div>`,
      pied: `<button class="bouton ligne" id="ae-non">Annuler</button><button class="bouton plein" id="ae-ok">Continuer</button>`
    });
    $('#ae-non').onclick = R.ouvrir;
    $('#ae-ok').onclick = async () => {
      const m = $('#ae-mdp').value;
      if (!(await Od.Coffre.verifierMdp(m))) return ($('#ae-err').textContent = 'Mot de passe incorrect.');
      try { await Od.Coffre.activerEmpreinte(m); ui.toast('Empreinte activée'); R.ouvrir(); }
      catch (e) { $('#ae-err').textContent = 'Empreinte non activée : ' + (e.message || e); }
    };
  }

  /* ---------- Feuille principale ---------- */
  R.ouvrir = async () => {
    const rc = Od.Coffre.reglages(), der = await Od.lire('derniere-sauvegarde', 0);
    const peutEmpreinte = await Od.Coffre.empreintePossible();
    const opt = (grp, val, txt, on) => `<button class="chip ${on ? 'on' : ''}" data-rg="${grp}" data-val="${val}">${txt}</button>`;
    ui.ouvrir({
      titre: 'Réglages et sauvegarde', pleine: true, corps: `
        <div class="section-titre" style="margin-top:4px">Sauvegarde</div>
        <p class="ligne-info">${der ? `Dernière sauvegarde : ${new Date(der).toLocaleDateString('fr-FR')}.` : 'Aucune sauvegarde pour l’instant.'} La désinstallation de l’appli efface toutes les données : garde une sauvegarde récente.</p>
        <div class="col-boutons"><button class="bouton plein" id="rg-exp">${ico('document')}Exporter une sauvegarde chiffrée</button><button class="bouton ligne" id="rg-imp">Restaurer une sauvegarde</button></div>
        ${Od.natif() && !Od.pluginDispo('NativeBiometric') ? `<div class="bandeau"><span>L’empreinte et l’envoi de fichier demandent la version complète de l’APK. Avant de l’installer, exporte une sauvegarde.</span></div>` : ''}
        <div class="section-titre">Coffre-fort</div>
        <div class="champ"><span>Verrouillage automatique</span><div class="chips">${opt('verrou', 0, 'En quittant l’appli', +rc.verrou === 0)}${[1, 2, 5, 15].map(m => opt('verrou', m, m + ' min', +rc.verrou === m)).join('')}</div></div>
        <div class="champ"><span>Prévenir avant expiration</span><div class="chips">${[3, 6, 9, 12].map(m => opt('alerte', m, m + ' mois', +rc.alerte === m)).join('')}</div></div>
        ${Od.Coffre.existe() ? `<div class="col-boutons">${peutEmpreinte ? (rc.empreinte ? `<button class="bouton ligne" id="rg-emp-off">${ico('empreinte')}Désactiver l’empreinte</button>` : `<button class="bouton ligne" id="rg-emp-on">${ico('empreinte')}Ouvrir le coffre avec l’empreinte</button>`) : ''}
          <button class="bouton ligne" id="rg-mdp">Changer le mot de passe du coffre</button></div>` : '<p class="ligne-info">Le coffre n’est pas encore créé (onglet Coffre).</p>'}
        <div class="section-titre">Listes de base</div>
        <button class="bouton ligne" id="rg-valise" style="width:100%">${ico('valise')}Modifier la valise de base</button>
        <button class="bouton ligne" id="rg-avant" style="width:100%;margin-top:8px">${ico('calendrier')}Modifier les préparatifs de base</button>
        <div class="section-titre">E-mail de rappel (alarme de valise)</div>
        <p class="ligne-info">Facultatif. Ton script Google envoie l’e-mail à l’heure de l’alarme (à 15 min près), avec ce qui n’était pas encore coché. Mode d’emploi : dossier <b>apps-script</b> du dépôt GitHub.</p>
        <label class="champ"><span>Adresse du script (…/exec)</span><input type="text" id="rm-url" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(Od.Alarme ? Od.Alarme.mail().url : '')}"></label>
        <label class="champ"><span>Jeton</span><input type="text" id="rm-jeton" autocomplete="off" spellcheck="false" value="${esc(Od.Alarme ? Od.Alarme.mail().jeton : '')}"></label>
        <p class="erreur" id="rm-err" role="alert"></p>
        <div class="col-boutons"><button class="bouton ligne" id="rm-ok">Enregistrer</button><button class="bouton ligne" id="rm-test">Envoyer un e-mail de test</button></div>
        <div class="pied">Odyssée v${Od.VERSION}<br>Cartes : Natural Earth · Villes : GeoNames (CC BY 4.0)<br>Polices Jost et Fraunces (OFL) · Icônes Lucide (ISC)</div>`
    });
    $('#rg-exp').onclick = exporter; $('#rg-imp').onclick = restaurer; $('#rg-valise').onclick = modeleValise; $('#rg-avant').onclick = () => modeleAvant();
    if ($('#rg-mdp')) $('#rg-mdp').onclick = changerMdp;
    if ($('#rg-emp-on')) $('#rg-emp-on').onclick = activerEmpreinte;
    if ($('#rg-emp-off')) $('#rg-emp-off').onclick = async () => { await Od.Coffre.desactiverEmpreinte(); ui.toast('Empreinte désactivée'); R.ouvrir(); };
    const rmLire = () => ({ url: $('#rm-url').value.trim(), jeton: $('#rm-jeton').value.trim() });
    const rmVerif = m => {
      if (!m.url && !m.jeton) return '';
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(m.url)) return 'Adresse attendue : https://script.google.com/macros/s/…/exec';
      if (m.jeton.length < 8) return 'Jeton trop court : copie celui affiché par la fonction « installer » du script.';
      return '';
    };
    $('#rm-ok').onclick = async () => {
      const m = rmLire(), e = rmVerif(m); $('#rm-err').textContent = e; if (e) return;
      await Od.Alarme.majMail(m);
      if (m.url) { for (const v of ui.voyages()) if (v.alarmeValise) await Od.Alarme.planifier(v, { immediat: true }); }
      ui.toast(m.url ? 'E-mail de rappel enregistré' : 'E-mail de rappel désactivé');
    };
    $('#rm-test').onclick = async () => {
      const m = rmLire(), e = rmVerif(m) || (!m.url ? 'Renseigne d’abord l’adresse et le jeton.' : ''); $('#rm-err').textContent = e; if (e) return;
      if (!navigator.onLine) { $('#rm-err').textContent = 'Pas de connexion.'; return; }
      const b = $('#rm-test'); b.disabled = true; b.textContent = 'Envoi…';
      try { await Od.Alarme.majMail(m); await Od.Alarme.testerMail(); ui.toast('E-mail de test envoyé : regarde ta boîte Gmail'); }
      catch (x) { $('#rm-err').textContent = 'Échec : ' + (x.message === 'Failed to fetch' ? 'script injoignable (adresse ou déploiement à vérifier)' : x.message); }
      finally { b.disabled = false; b.textContent = 'Envoyer un e-mail de test'; }
    };
    $('#f-corps').querySelectorAll('[data-rg]').forEach(b => {
      b.onclick = async () => {
        await Od.Coffre.majReglages({ [b.dataset.rg]: +b.dataset.val });
        b.parentNode.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
      };
    });
  };
  R._tests = { fabriquer, lire };
})();
