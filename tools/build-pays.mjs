// Génère docs/data/pays-infos.json : capitale, monnaies, langues, indicatif, fuseaux, côté de conduite
// Usage : cd tools && npm i && node build-pays.mjs
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const W = require('world-countries');
const ct = require('countries-and-timezones');
// pays où l'on roule à gauche (liste établie, cf. worldstandards.eu)
const GAUCHE = new Set('AG AI AU BB BD BM BN BS BT BW CC CK CX CY DM FJ FK GB GD GG GY HK IE IM IN JE JM JP KE KI KN KY LC LK LS MO MS MT MU MV MW MY MZ NA NF NP NR NU NZ PG PK PN SB SC SG SH SR SZ TC TH TK TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW'.split(' '));
// noms français des capitales (repris de la base de villes)
const FR = {};
for (const l of fs.readFileSync('../docs/data/villes.txt', 'utf8').split('\n')) { const [n, fr, cc] = l.split('|'); if (fr) FR[`${n}|${cc}`] = fr; }
// continent en français (les Amériques séparées en Nord et Sud)
const continent = c => c.region === 'Europe' ? 'Europe' : c.region === 'Africa' ? 'Afrique' : c.region === 'Asia' ? 'Asie' : c.region === 'Oceania' ? 'Océanie'
  : c.region === 'Antarctic' ? 'Antarctique' : c.subregion === 'South America' ? 'Amérique du Sud' : 'Amérique du Nord';
const out = {};
for (const c of W) {
  const cc = c.cca2;
  const idd = c.idd && c.idd.root ? (c.idd.suffixes && c.idd.suffixes.length === 1 ? c.idd.root + c.idd.suffixes[0] : c.idd.root) : '';
  const pays = ct.getCountry(cc);
  out[cc] = {
    cap: FR[`${(c.capital || [])[0]}|${cc}`] || (c.capital || [])[0] || '',
    dev: Object.keys(c.currencies || {}),
    lang: c.languages || {},
    idd,
    tz: pays ? pays.timezones : [],
    g: GAUCHE.has(cc) ? 1 : 0,
    ll: c.latlng,
    co: continent(c)
  };
}
fs.writeFileSync('../docs/data/pays-infos.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'pays', (fs.statSync('../docs/data/pays-infos.json').size / 1024).toFixed(0), 'Ko');
