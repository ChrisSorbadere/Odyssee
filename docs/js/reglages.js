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

  const empreinte = async u => K().b64(new Uint8Array(await crypto.subtle.digest('SHA-256', u)));
  async function fabriquer(mdp) {
    const entrees = await Od.lireTout();
    const sel = K().alea(16), cle = await K().cle(mdp, sel);
    const b = await K().chiffrer(cle, new TextEncoder().encode(versJson({ version: Od.VERSION, date: new Date().toISOString(), entrees })));
    return JSON.stringify({ format: 'odyssee-sauvegarde', v: 1, iter: 310000, sel: K().b64(sel), iv: K().b64(b.iv), controle: await empreinte(b.ct), donnees: K().b64(b.ct) });
  }
  async function lire(texte, mdp) {
    let o; try { o = JSON.parse(texte); } catch { throw new Error(/^\s*\{"format":"odyssee-sauvegarde"/.test(texte) ? 'Sauvegarde incomplète : le fichier est coupé.' : 'Ce fichier n’est pas une sauvegarde Odyssée.'); }
    if (!o || o.format !== 'odyssee-sauvegarde') throw new Error('Ce fichier n’est pas une sauvegarde Odyssée.');
    let ct; try { ct = K().deB64(o.donnees); } catch { throw new Error('Sauvegarde abîmée : le fichier a été modifié ou mal copié.'); }
    if (o.controle && o.controle !== await empreinte(ct)) throw new Error('Sauvegarde abîmée : le fichier a été modifié ou mal copié.');
    const cle = await K().cle(mdp, K().deB64(o.sel), o.iter || 310000);
    let clair; try { clair = await K().dechiffrer(cle, { iv: K().deB64(o.iv), ct }); } catch { throw new Error(o.controle ? 'Mot de passe incorrect.' : 'Mot de passe incorrect, ou fichier abîmé.'); }
    const c = depuisJson(new TextDecoder().decode(clair));
    if (!c || !Array.isArray(c.entrees)) throw new Error('Sauvegarde abîmée.');
    return c;
  }
  R.livrerOctets = async (nom, octets, type) => {
    if (Od.natif()) {
      const r = await Od.plugin('Filesystem').writeFile({ path: nom, data: K().b64(octets), directory: 'CACHE' });
      try { await Od.plugin('Share').share({ files: [r.uri], dialogTitle: 'Enregistrer' }); } catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) throw e; }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([octets], { type })); a.download = nom; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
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
      if (ok) { Od.ecrire('derniere-sauvegarde', Date.now()).then(R.rappel); }
      ui.toast(ok ? 'Sauvegarde copiée : colle-la dans un e-mail ou un message à toi-même' : 'Copie impossible : sélectionne le texte à la main');
    };
    if ($('#st-mail')) $('#st-mail').onclick = () => { location.href = 'mailto:?subject=' + encodeURIComponent('Sauvegarde Odyssée ' + new Date().toLocaleDateString('fr-FR')) + '&body=' + encodeURIComponent(texte); };
  }

  function exporter() {
    ui.ouvrir({
      titre: 'Exporter une sauvegarde', retour: R.ouvrir,
      corps: `<p class="ligne-info">Tout est enregistré dans un seul fichier chiffré : voyages, billets, notes, liens et valises. Range-le en lieu sûr : Google Drive, e-mail à toi-même…</p>
        <label class="champ"><span>Mot de passe de la sauvegarde</span><input type="password" class="saisie" id="sv-1" autocomplete="new-password"></label>
        <label class="champ"><span>Confirmation</span><input type="password" class="saisie" id="sv-2" autocomplete="new-password"></label>
        <p class="ligne-info">Il sera demandé pour restaurer : note-le, personne ne peut le retrouver.</p><div class="erreur" id="sv-err" role="alert"></div>`,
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
        const j = Od.auj();
        const mode = await livrer(`odyssee-sauvegarde-${j}.json`, txt);
        // Android ne dit pas si le fichier a été rangé ou le partage fermé : on demande
        const fait = mode === 'texte' ? false : mode !== 'partage-incertain' || await ui.confirmer('As-tu bien enregistré ou envoyé le fichier de sauvegarde ?', 'Oui, c’est fait', 'Non');
        if (fait) { await Od.ecrire('derniere-sauvegarde', Date.now()); R.rappel(); }
        if (mode === 'partage-incertain') { ui.fermer(); ui.toast(fait ? 'Sauvegarde notée' : 'Sauvegarde non faite : recommence quand tu veux'); }
        else if (mode !== 'texte') { ui.fermer(); ui.toast('Sauvegarde prête'); }
      } catch (e) { b.disabled = false; b.textContent = 'Exporter'; err('Échec : ' + (e.message || e)); }
    };
  }
  const restaurer = R.restaurer = () => {
    ui.ouvrir({
      titre: 'Restaurer une sauvegarde', retour: R.ouvrir,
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
        const l = c.entrees.find(([k]) => k === 'voyages'), n = l && Array.isArray(l[1]) ? l[1].length : 0, ici = ui.voyages().length;
        if (!await ui.confirmer(`Sauvegarde du ${new Date(c.date).toLocaleDateString('fr-FR')} : ${n} voyage${n > 1 ? 's' : ''}. ${Od.panne ? 'Elle remplacera les données illisibles.' : `Elle remplacera le contenu actuel (${ici} voyage${ici > 1 ? 's' : ''}). Tu pourras revenir en arrière depuis les Réglages.`}`, 'Restaurer')) { b.disabled = false; b.textContent = 'Restaurer'; return; }
        b.textContent = 'Restauration…';
        if (!Od.panne) { try { await Od.secours.garder(); } catch { if (!await ui.confirmer('Pas assez de place pour garder une copie du contenu actuel. Restaurer quand même ?', 'Restaurer sans copie', 'Annuler', true)) { b.disabled = false; b.textContent = 'Restaurer'; return; } } }
        await Od.remplacerTout(c.entrees);
        ui.toast(`Sauvegarde du ${new Date(c.date).toLocaleDateString('fr-FR')} restaurée (${n} voyages)`);
        setTimeout(() => location.reload(), 900);
      } catch (e) { b.disabled = false; b.textContent = 'Restaurer'; err(e.message || String(e)); }
    };
  };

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
    ui.ouvrir({ titre: 'Valise de base', corps: '', pleine: true, garde: true, retour: R.ouvrir, pied: `<button class="bouton ligne" id="mv-non">Annuler</button><button class="bouton plein" id="mv-ok">Enregistrer</button>` });
    rendre();
    $('#mv-non').onclick = R.ouvrir;
    $('#mv-ok').onclick = async () => { await Od.Valise.majModele(l); ui.toast('Valise de base enregistrée'); R.ouvrir(); };
  }

  /* ---------- Préparatifs de base ---------- */
  function modeleAvant(l = Od.Avant.modele(), touche = false) {
    const A = Od.Avant, nomSi = si => (A.conditions.find(c => c[0] === (si || '')) || [, ''])[1];
    const enfant = (titre, x, i) => A.editer({
      titre, x, supprimer: i >= 0 ? 'Retirer de la liste' : null, annuler: () => modeleAvant(l, touche),
      retour: r => { if (i < 0) l.push({ ...r, id: 'm' + Od.id() }); else if (r) l[i] = r; else l.splice(i, 1); modeleAvant(l, true); }
    });
    ui.ouvrir({
      titre: 'Préparatifs de base', pleine: true, garde: touche, dejaModifie: touche, retour: R.ouvrir,
      corps: `<p class="ligne-info">Cette liste est proposée dans chaque voyage prévu, selon la destination. Touche un préparatif pour le modifier ou le retirer.</p>
        ${A.groupes.map(([j, titre]) => { const g = l.map((x, i) => [x, i]).filter(([x]) => +x.j === j); return g.length ? `<div class="section-titre">${titre}</div>${g.map(([x, i]) => `<button class="va-ligne av-base" data-mi="${i}" style="width:100%;text-align:left"><span style="flex:1">${esc(x.t)}${x.si ? `<br><small class="ligne-info">${esc(nomSi(x.si))}</small>` : ''}</span>${ico('crayon')}</button>`).join('')}` : ''; }).join('')}
        <button class="bouton ligne" id="ma-ajout" style="width:100%;margin-top:14px">${ico('plus')}Ajouter un préparatif</button>
        <button class="lien-ajout" id="ma-defaut">Revenir à la liste d’origine</button>`,
      pied: `<button class="bouton ligne" id="ma-non">Annuler</button><button class="bouton plein" id="ma-ok">Enregistrer</button>`
    });
    $('#f-corps').querySelectorAll('[data-mi]').forEach(b => { b.onclick = () => enfant('Modifier le préparatif', l[+b.dataset.mi], +b.dataset.mi); });
    $('#ma-ajout').onclick = () => enfant('Nouveau préparatif', { j: 7 }, -1);
    $('#ma-defaut').onclick = () => modeleAvant(A.defaut(), true);
    $('#ma-non').onclick = R.ouvrir;
    $('#ma-ok').onclick = async () => { await A.majModele(l); ui.toast('Préparatifs de base enregistrés'); R.ouvrir(); };
  }

  /* ---------- Feuille principale ---------- */
  R.ouvrir = async () => {
    const der = await Od.lire('derniere-sauvegarde', 0), sec = await Od.secours.date(), ancien = await Od.AncienCoffre.existe();
    ui.ouvrir({
      titre: 'Réglages et sauvegarde', page: true, corps: `
        <div class="section-titre" style="margin-top:4px">Sauvegarde</div>
        <p class="ligne-info">${der ? `Dernière sauvegarde : ${new Date(der).toLocaleDateString('fr-FR')}.` : 'Aucune sauvegarde pour l’instant.'} La désinstallation de l’appli efface toutes les données : garde une sauvegarde récente.</p>
        <div class="col-boutons"><button class="bouton plein" id="rg-exp">${ico('document')}Exporter une sauvegarde chiffrée</button><button class="bouton ligne" id="rg-imp">Restaurer une sauvegarde</button>${sec ? `<button class="bouton ligne" id="rg-secours">Revenir avant la restauration du ${new Date(sec).toLocaleDateString('fr-FR')}</button>` : ''}</div>
        ${Od.natif() && !Od.pluginDispo('Filesystem') ? `<div class="bandeau"><span>L’envoi de fichier demandent la version complète de l’APK. Avant de l’installer, exporte une sauvegarde.</span></div>` : ''}
        <div class="section-titre">Listes de base</div>
        <button class="bouton ligne" id="rg-valise" style="width:100%">${ico('valise')}Modifier la valise de base</button>
        <button class="bouton ligne" id="rg-avant" style="width:100%;margin-top:8px">${ico('calendrier')}Modifier les préparatifs de base</button>
        ${ancien ? `<div class="section-titre">Ancien coffre</div><p class="ligne-info">Des documents de l’ancien coffre-fort sont encore sur ce téléphone.</p><button class="bouton ligne" id="rg-ancien" style="width:100%">Récupérer ou effacer</button>` : ''}
        <div class="section-titre">Application</div><button class="bouton ligne" id="rg-maj" style="width:100%">Rechercher une mise à jour</button>
        <div class="pied">Odyssée v${Od.VERSION}<br>Cartes : Natural Earth · Villes : GeoNames (CC BY 4.0)<br>Polices Jost et Fraunces (OFL) · Icônes Lucide (ISC) · Lecture des PDF : PDF.js (Apache 2.0)</div>`
    });
    $('#rg-exp').onclick = exporter; $('#rg-imp').onclick = restaurer; $('#rg-valise').onclick = modeleValise; $('#rg-avant').onclick = () => modeleAvant();
    $('#rg-maj').onclick = e => Od.Maj && Od.Maj.verifier(e.currentTarget);
    if ($('#rg-ancien')) $('#rg-ancien').onclick = Od.AncienCoffre.ouvrir;
    if ($('#rg-secours')) $('#rg-secours').onclick = async () => {
      if (!await ui.confirmer(`Revenir au contenu d’avant la restauration du ${new Date(sec).toLocaleDateString('fr-FR')} ? Ce que tu as ajouté depuis sera remplacé.`, 'Revenir en arrière', 'Annuler', true)) return;
      try { await Od.secours.reprendre(); ui.toast('Ancien contenu remis'); setTimeout(() => location.reload(), 900); } catch (e) { ui.toast('Impossible : ' + (e.message || e)); }
    };
  };

  /* ---------- Rappel de sauvegarde (bandeau sur la carte) ---------- */
  R.rappel = async () => {
    const [der, modif, report] = await Promise.all([Od.lire('derniere-sauvegarde', 0), Od.lire('derniere-modif', 0), Od.lire('rappel-sauvegarde-report', 0)]);
    const vrais = ui.voyages().filter(v => !v.demo), J = 864e5, now = Date.now();
    const change = vrais.length && (!der || modif > der), auj = Od.auj();
    const depart = vrais.find(v => Od.precision(v.debut) === 'jour' && Od.ecartJours(auj, v.debut) >= 0 && Od.ecartJours(auj, v.debut) <= 7);
    const utile = change && now > report && (now - der > 30 * J || (depart && now - der > 7 * J));
    let b = $('#alerte-sauvegarde');
    if (!utile || $('#alerte-valise')) { if (b) { b.remove(); Od.Carte.taille(); } return; }
    if (b) return;
    b = document.createElement('div'); b.id = 'alerte-sauvegarde'; b.className = 'alerte-valise';
    b.innerHTML = `<button class="t" data-r="oui">${depart ? `Départ ${esc(Od.dans(depart.debut))} : pense à <b>faire une sauvegarde</b>` : 'Pense à <b>faire une sauvegarde</b>'}</button><button class="mini" data-r="non" aria-label="Me le rappeler dans une semaine">${ico('x')}</button>`;
    $('#e-carte .entete').after(b);
    b.onclick = async e => {
      const r = e.target.closest('[data-r]'); if (!r) return;
      if (r.dataset.r === 'oui') return exporter();
      await Od.ecrire('rappel-sauvegarde-report', now + 7 * J); b.remove(); Od.Carte.taille();
    };
    Od.Carte.taille();
  };
  R._tests = { fabriquer, lire };
})();
