/* Odyssée — ancien coffre-fort (retiré en 0.8.0).
   L'appli ne crée plus de coffre. S'il en reste un sur le téléphone, les Réglages permettent de récupérer
   ses documents puis de l'effacer. Rien n'est effacé sans demande. Ce fichier pourra disparaître ensuite. */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui, K = Od.crypto;
  const A = Od.AncienCoffre = {};
  const SERVEUR = 'io.github.chrissorbadere.odyssee.coffre';
  const NOMS = { passeport: 'Passeport', identite: 'Carte d’identité', permis: 'Permis de conduire', ceam: 'Carte européenne d’assurance maladie', sante: 'Assurance santé', voyage: 'Assurance voyage', visa: 'Visa', autre: 'Autre document' };
  A.existe = async () => !!await Od.lire('coffre', null);

  async function empreinte() {
    if (!Od.pluginDispo('NativeBiometric')) return null;
    try {
      const NB = Od.plugin('NativeBiometric');
      await NB.verifyIdentity({ reason: 'Ouvrir l’ancien coffre', title: 'Odyssée', subtitle: 'Ancien coffre', negativeButtonText: 'Mot de passe' });
      return (await NB.getCredentials({ server: SERVEUR })).password;
    } catch { return null; }
  }
  A.ouvrir = async () => {
    const coffre = await Od.lire('coffre', null), regl = await Od.lire('coffre-reglages', null) || {};
    if (!coffre) return ui.toast('Il n’y a plus de coffre sur ce téléphone');
    ui.ouvrir({
      titre: 'Ancien coffre', retour: Od.Reglages.ouvrir,
      corps: `<p class="ligne-info">Le coffre a été retiré de l’appli, mais tes documents sont encore sur ce téléphone, chiffrés. Ouvre-le pour les recopier dans ton autre application, puis efface-le.</p>
        <form id="ac-form"><label class="champ"><span>Mot de passe du coffre</span><input type="password" class="saisie" id="ac-mdp" autocomplete="off"></label>
        ${coffre.indice ? `<p class="ligne-info">Indice : ${esc(coffre.indice)}</p>` : ''}<div class="erreur" id="ac-err" role="alert"></div>
        <button class="bouton plein" type="submit" style="width:100%">Voir mes documents</button></form>
        ${regl.empreinte && Od.pluginDispo('NativeBiometric') ? `<button class="bouton ligne" id="ac-emp" style="width:100%;margin-top:8px">${ico('empreinte')}Ouvrir avec l’empreinte</button>` : ''}
        <button class="bouton danger" id="ac-suppr" style="width:100%;margin-top:24px">${ico('poubelle')}Effacer le coffre définitivement</button>`
    });
    const essayer = async mdp => {
      const k = await K.cle(mdp, coffre.sel, coffre.iter || 310000);
      try { await K.dechiffrer(k, coffre.verif); } catch { $('#ac-err').textContent = 'Mot de passe incorrect.'; return; }
      montrer(k, K.objet(await K.dechiffrer(k, coffre.docs)));
    };
    $('#ac-form').onsubmit = e => { e.preventDefault(); $('#ac-err').textContent = 'Ouverture…'; essayer($('#ac-mdp').value); };
    if ($('#ac-emp')) $('#ac-emp').onclick = async () => { const m = await empreinte(); if (m) essayer(m); else $('#ac-err').textContent = 'L’empreinte n’a pas ouvert le coffre : tape le mot de passe.'; };
    $('#ac-suppr').onclick = effacer;
  };
  async function montrer(cle, docs) {
    const urls = [], l = (k, v) => (v ? `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>` : '');
    const visuels = [];
    for (const d of docs) for (const id of d.scans || []) {
      const b = await Od.lire('scan:' + id); if (!b) continue;
      try { const o = await K.dechiffrer(cle, b), u = URL.createObjectURL(new Blob([o], { type: 'image/jpeg' })); urls.push(u); visuels.push({ d, o, u, id }); } catch { /* photo abîmée */ }
    }
    ui.ouvrir({
      titre: 'Ancien coffre', page: true, retour: Od.Reglages.ouvrir, fermeture: () => urls.forEach(u => URL.revokeObjectURL(u)),
      corps: `<p class="ligne-info">${docs.length ? `${docs.length} document${docs.length > 1 ? 's' : ''}. Recopie ce qu’il te faut, puis efface le coffre.` : 'Le coffre est vide : tu peux l’effacer.'}</p>
        ${docs.map(d => `<div class="section-titre">${esc(d.nom || NOMS[d.type] || 'Document')}</div><div class="kvs">${l('Type', NOMS[d.type])}${l('Titulaire', d.titulaire)}${l('Numéro', d.numero)}${l('Délivré par', d.pays)}${l('Délivré le', Od.date(d.emis))}${l('Expire le', Od.date(d.exp))}${l('Contact', d.contact)}${l('Notes', d.notes)}</div>
          ${visuels.filter(v => v.d === d).map(v => `<img class="ac-photo" src="${v.u}" alt="Photo du document"><button class="bouton ligne" data-ac="${v.id}" style="width:100%;margin:8px 0 14px">${ico('externe')}Enregistrer cette photo</button>`).join('')}`).join('')}`,
      pied: `<button class="bouton danger" id="ac-suppr2">${ico('poubelle')}Effacer le coffre définitivement</button>`
    });
    $('#f-corps').querySelectorAll('[data-ac]').forEach(b => { b.onclick = async () => { const v = visuels.find(x => x.id === b.dataset.ac); try { await Od.Reglages.livrerOctets(`document-${v.id}.jpg`, v.o, 'image/jpeg'); } catch (e) { ui.toast('Enregistrement impossible : ' + (e.message || e)); } }; });
    $('#ac-suppr2').onclick = effacer;
  }
  async function effacer() {
    if (!await ui.confirmer('Effacer le coffre et tous ses documents de ce téléphone ? C’est définitif.', 'Effacer définitivement', 'Annuler', true)) return;
    for (const c of await Od.cles()) if (/^(coffre|coffre-alertes|coffre-reglages)$|^scan:/.test(c)) await Od.supprimer(c);
    if (Od.pluginDispo('NativeBiometric')) { try { await Od.plugin('NativeBiometric').deleteCredentials({ server: SERVEUR }); } catch { /* rien d'enregistré */ } }
    ui.fermer(); ui.toast('Coffre effacé');
  }
})();
