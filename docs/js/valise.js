/* Odyssée — checklist de valise : un modèle de base, copié dans chaque voyage */
'use strict';
(() => {
  const { esc, ico } = Od;
  const $ = s => document.querySelector(s);
  const ui = Od.ui;
  const V = Od.Valise = {};
  const DEFAUT = [
    'Passeport ou carte d’identité', 'Billets et réservations', 'Carte bancaire et un peu d’espèces', 'Attestation d’assurance voyage',
    'Carte européenne d’assurance maladie', 'Permis de conduire', 'Téléphone et chargeur', 'Adaptateur de prise', 'Batterie externe',
    'Médicaments habituels', 'Trousse de toilette', 'Lunettes de soleil', 'Vêtements selon la météo', 'Écouteurs'
  ];
  let modele = DEFAUT.slice();
  Od.lire('valise-modele', null).then(m => { if (Array.isArray(m) && m.length) modele = m; });
  V.modele = () => modele.slice();
  V.majModele = async l => { modele = l.filter(Boolean); await Od.ecrire('valise-modele', modele); };
  V.defaut = () => DEFAUT.slice();

  const trouver = id => ui.voyages().find(v => v.id === id);
  const enregistrer = () => ui.sauverVoyages();

  V.section = v => {
    const l = v.valise;
    if (!l || !l.length) {
      if (v.statut !== 'prevu') return '';
      return `<div class="section-titre">Valise</div><button class="lien-ajout" data-va="creer" data-v="${v.id}">${ico('valise')}Préparer la valise (${modele.length} éléments de base)</button>`;
    }
    const n = l.filter(x => x.ok).length;
    return `<div class="section-titre">Valise · <span class="num">${n}/${l.length}</span></div>
      <div class="valise" data-v="${v.id}">${l.map((x, i) => `<div class="va-ligne"><label class="case grande"><input type="checkbox" data-va="coche" data-i="${i}" ${x.ok ? 'checked' : ''}><span class="${x.ok ? 'fait' : ''}">${esc(x.t)}</span></label><button class="mini" data-va="suppr" data-i="${i}" aria-label="Retirer">${ico('x')}</button></div>`).join('')}
      <form class="va-ajout" data-va-form="${v.id}"><input type="text" class="saisie" placeholder="Ajouter un élément" maxlength="80" aria-label="Ajouter un élément"><button class="mini" type="submit" aria-label="Ajouter">${ico('plus')}</button></form>
      <button class="lien-ajout" data-va="raz" data-v="${v.id}">Tout décocher</button></div>`;
  };
  function rafraichir(id) {
    const v = trouver(id); if (!v) return;
    const y = $('#f-corps').scrollTop;
    ui.detailVoyage(id); $('#f-corps').scrollTop = y;
  }
  $('#f-corps').addEventListener('click', e => {
    const b = e.target.closest('[data-va]'); if (!b || b.dataset.va === 'coche') return;
    const id = b.dataset.v || b.closest('[data-v]')?.dataset.v, v = trouver(id); if (!v) return;
    const a = b.dataset.va;
    if (a === 'creer') v.valise = modele.map(t => ({ t, ok: false }));
    else if (a === 'suppr') v.valise.splice(+b.dataset.i, 1);
    else if (a === 'raz') v.valise.forEach(x => { x.ok = false; });
    enregistrer(); rafraichir(id);
  });
  $('#f-corps').addEventListener('change', e => {
    const c = e.target; if (c.dataset.va !== 'coche') return;
    const id = c.closest('[data-v]').dataset.v, v = trouver(id); if (!v) return;
    v.valise[+c.dataset.i].ok = c.checked;
    c.nextElementSibling.classList.toggle('fait', c.checked);
    const t = c.closest('.valise').previousElementSibling.querySelector('.num');
    if (t) t.textContent = `${v.valise.filter(x => x.ok).length}/${v.valise.length}`;
    enregistrer();
  });
  $('#f-corps').addEventListener('submit', e => {
    const f = e.target.closest('[data-va-form]'); if (!f) return;
    e.preventDefault();
    const v = trouver(f.dataset.vaForm), t = f.querySelector('input').value.trim(); if (!v || !t) return;
    v.valise.push({ t, ok: false }); enregistrer(); rafraichir(v.id);
    setTimeout(() => { const i = $('#f-corps .va-ajout input'); i && i.focus(); }, 50);
  });
})();
