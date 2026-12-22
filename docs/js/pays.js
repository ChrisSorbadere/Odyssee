/* Odyssée — infos pratiques par pays (hors ligne) et liens vers les sources officielles à jour */
'use strict';
(() => {
  const { esc, ico } = Od;
  const P = Od.Pays = {};
  let infos = {};
  fetch('./data/pays-infos.json').then(r => r.json()).then(j => { infos = j; }).catch(() => {});

  // Espace économique européen + Suisse : 112 partout, carte européenne d'assurance maladie valable
  P.UE = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH MQ GP RE GF YT MF'.split(' '));
  const URGENCES = { US: '911', CA: '911', MX: '911', GB: '999 ou 112' };
  const ICI = 'Europe/Madrid';

  const SLUGS = { US: 'etats-unis', GB: 'royaume-uni' };
  const slug = cc => SLUGS[cc] || Od.norm(Od.nomPays(cc)).replace(/ /g, '-');
  P.liens = cc => {
    const s = slug(cc);
    const commun = [
      ['Vaccins et paludisme (Institut Pasteur)', 'https://www.pasteur.fr/fr/sante/vaccinations-internationales-et-conseils-aux-voyageurs'],
      ['Prises électriques et tension', 'https://www.worldstandards.eu/electricity/plug-voltage-by-country/']
    ];
    if (Od.OUTRE_MER.has(cc)) return commun; // territoire français : pas de page « conseils aux voyageurs »
    return [
      ['Conseils aux voyageurs (sécurité, lois, coutumes)', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${s}/conseils-aux-voyageurs-securite`],
      ['Dernières alertes', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${s}/dernieres-minutes-et-alertes`],
      ['Entrée et séjour (passeport, visa)', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${s}/conseils-aux-voyageurs-entree-sejour`],
      ['Santé (France Diplomatie)', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${s}/conseils-aux-voyageurs-sante`],
      ['Vaccins et paludisme (Institut Pasteur)', 'https://www.pasteur.fr/fr/sante/vaccinations-internationales-et-conseils-aux-voyageurs'],
      ['Visa selon ta nationalité (Sherpa)', 'https://apply.joinsherpa.com/travel-restrictions'],
      ['Prises électriques et tension', 'https://www.worldstandards.eu/electricity/plug-voltage-by-country/'],
      ['Contacts utiles, numéros d’urgence', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${s}/conseils-aux-voyageurs-contacts-utiles`],
      ['Si une page ne s’ouvre pas : tous les pays', 'https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs']
    ];
  };

  /** décalage en minutes d'un fuseau à une date donnée */
  function decalage(tz, d = new Date()) {
    try {
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(d).find(x => x.type === 'timeZoneName').value;
      const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(p); if (!m) return 0;
      return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0));
    } catch { return null; }
  }
  const ecart = min => { if (!min) return 'même heure qu’à Saragosse'; const h = Math.abs(min) / 60; return `${min > 0 ? '+' : '−'}${Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')} h par rapport à Saragosse`; };
  function heure(cc) {
    const tz = (infos[cc] || {}).tz || []; if (!tz.length) return '';
    const ici = decalage(ICI);
    const ecarts = [...new Set(tz.map(z => decalage(z)).filter(x => x != null).map(x => x - ici))].sort((a, b) => a - b);
    if (!ecarts.length) return '';
    if (ecarts.length === 1) {
      const h = new Intl.DateTimeFormat('fr-FR', { timeZone: tz[0], hour: '2-digit', minute: '2-digit' }).format(new Date());
      return `${h} en ce moment · ${ecart(ecarts[0])}`;
    }
    return `plusieurs fuseaux : de ${ecart(ecarts[0]).replace(' par rapport à Saragosse', '')} à ${ecart(ecarts[ecarts.length - 1])}`;
  }
  function langues(l) {
    let dn = null; try { dn = new Intl.DisplayNames(['fr'], { type: 'language' }); } catch {}
    return Object.entries(l || {}).map(([c, en]) => { try { const n = dn && dn.of(c); return n && n !== c ? n : en; } catch { return en; } }).join(', ');
  }
  function monnaies(d) {
    let dn = null; try { dn = new Intl.DisplayNames(['fr'], { type: 'currency' }); } catch {}
    return (d || []).map(c => { let n = c; try { n = dn ? dn.of(c) : c; } catch {} return `${n} (${c})`; }).join(', ');
  }

  /** bloc « Infos pratiques » dans la fiche pays */
  P.bloc = cc => {
    const i = infos[cc];
    if (!i) return '';
    const kv = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>` : '';
    const urg = P.UE.has(cc) ? '112' : URGENCES[cc] || '';
    return `<div class="section-titre" style="margin-top:8px">Infos pratiques</div><div class="kvs">
      ${kv('Capitale', i.cap)}${kv('Heure', heure(cc))}${kv('Monnaie', monnaies(i.dev))}${kv('Langue(s)', langues(i.lang))}
      ${kv('Indicatif', i.idd)}${kv('Conduite', i.g ? 'à gauche' : 'à droite')}
      ${kv('Urgences', urg ? urg : 'voir « Contacts utiles » ci-dessous')}
      ${kv('Assurance maladie', P.UE.has(cc) ? 'carte européenne valable' : 'pas de carte européenne : assurance voyage indispensable')}</div>
      <div class="section-titre">Avant d’y aller : sources à jour</div>
      ${P.liens(cc).map(([t, u]) => `<a class="lien" href="${esc(u)}" data-externe><span class="txt"><span class="t">${esc(t)}</span></span>${ico('externe', 'ext')}</a>`).join('')}
      <p class="ligne-info">${Od.OUTRE_MER.has(cc) ? 'Territoire français, compté avec la France dans tes pays visités. ' : ''}Sécurité, lois, coutumes et santé changent : l’appli renvoie vers les pages officielles plutôt que d’en garder une copie qui vieillirait.</p>`;
  };
  P.infos = cc => infos[cc];
  P.horsEuro = cc => { const i = infos[cc]; return !!(i && i.dev.length && !i.dev.includes('EUR')); };
})();
