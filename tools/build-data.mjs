// Génère les données hors ligne d'Odyssée dans docs/data/
// Usage : cd tools && npm i && node build-data.mjs
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const cities = require('all-the-cities');
const iso = require('i18n-iso-countries');
iso.registerLocale(require('i18n-iso-countries/langs/fr.json'));

const OUT = '../docs/data';
fs.mkdirSync(OUT, { recursive: true });

// --- Pays : contours (110m vue d'ensemble, 50m zoom) + noms français ---
for (const r of ['110m', '50m']) {
  const t = JSON.parse(fs.readFileSync(`node_modules/world-atlas/countries-${r}.json`));
  // id manquants (Kosovo, Chypre du Nord, Somaliland) : codes maison
  const extra = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
  for (const g of t.objects.countries.geometries) {
    const a2 = g.id ? iso.numericToAlpha2(g.id) : extra[g.properties.name];
    g.properties = { c: a2 || '', n: a2 ? (iso.getName(a2, 'fr') || g.properties.name) : g.properties.name };
    if (a2 === 'XK') g.properties.n = 'Kosovo';
    delete g.id;
  }
  fs.writeFileSync(`${OUT}/pays-${r}.json`, JSON.stringify(t));
}
const noms = {};
for (const a2 of Object.keys(iso.getAlpha2Codes())) noms[a2] = iso.getName(a2, 'fr');
noms.XK = 'Kosovo';
fs.writeFileSync(`${OUT}/noms-pays.json`, JSON.stringify(noms));

// --- Villes : toutes celles de la base (≥ 1 000 hab. et chefs-lieux), triées par population, noms français des grandes villes ---
const FR = {
  'Zaragoza|ES': 'Saragosse', 'Seville|ES': 'Séville', 'Sevilla|ES': 'Séville', 'Cordoba|ES': 'Cordoue', 'Córdoba|ES': 'Cordoue',
  'A Coruña|ES': 'La Corogne', 'Cadiz|ES': 'Cadix', 'Cádiz|ES': 'Cadix', 'Saragossa|ES': 'Saragosse', 'Pamplona|ES': 'Pampelune',
  'Donostia / San Sebastián|ES': 'Saint-Sébastien', 'San Sebastián|ES': 'Saint-Sébastien', 'Palma|ES': 'Palma de Majorque',
  'Valencia|ES': 'Valence', 'Barcelona|ES': 'Barcelone', 'Tarragona|ES': 'Tarragone', 'Gerona|ES': 'Gérone', 'Girona|ES': 'Gérone',
  'Lleida|ES': 'Lérida', 'Granada|ES': 'Grenade', 'Malaga|ES': 'Malaga', 'Santiago de Compostela|ES': 'Saint-Jacques-de-Compostelle',
  'Salamanca|ES': 'Salamanque', 'Segovia|ES': 'Ségovie', 'Toledo|ES': 'Tolède', 'Huesca|ES': 'Huesca', 'Majadahonda|ES': 'Majadahonda',
  'Lisbon|PT': 'Lisbonne', 'Porto|PT': 'Porto', 'Coimbra|PT': 'Coimbra',
  'London|GB': 'Londres', 'Edinburgh|GB': 'Édimbourg', 'Canterbury|GB': 'Cantorbéry', 'Dover|GB': 'Douvres', 'Cardiff|GB': 'Cardiff',
  'Dublin|IE': 'Dublin', 'Brussels|BE': 'Bruxelles', 'Antwerpen|BE': 'Anvers', 'Antwerp|BE': 'Anvers', 'Gent|BE': 'Gand', 'Brugge|BE': 'Bruges',
  'Liège|BE': 'Liège', 'Mechelen|BE': 'Malines', 'Leuven|BE': 'Louvain', 'The Hague|NL': 'La Haye', 'Den Haag|NL': 'La Haye',
  'Munich|DE': 'Munich', 'Cologne|DE': 'Cologne', 'Köln|DE': 'Cologne', 'Aachen|DE': 'Aix-la-Chapelle', 'Mainz|DE': 'Mayence',
  'Trier|DE': 'Trèves', 'Nuremberg|DE': 'Nuremberg', 'Nürnberg|DE': 'Nuremberg', 'Hamburg|DE': 'Hambourg', 'Dresden|DE': 'Dresde',
  'Frankfurt am Main|DE': 'Francfort', 'Hanover|DE': 'Hanovre', 'Hannover|DE': 'Hanovre', 'Brunswick|DE': 'Brunswick',
  'Bremen|DE': 'Brême', 'Leipzig|DE': 'Leipzig', 'Freiburg|DE': 'Fribourg-en-Brisgau', 'Regensburg|DE': 'Ratisbonne',
  'Augsburg|DE': 'Augsbourg', 'Koblenz|DE': 'Coblence', 'Saarbrücken|DE': 'Sarrebruck', 'Berlin|DE': 'Berlin',
  'Vienna|AT': 'Vienne', 'Salzburg|AT': 'Salzbourg', 'Geneva|CH': 'Genève', 'Zurich|CH': 'Zurich', 'Basel|CH': 'Bâle',
  'Bern|CH': 'Berne', 'Lucerne|CH': 'Lucerne', 'Fribourg|CH': 'Fribourg',
  'Rome|IT': 'Rome', 'Milan|IT': 'Milan', 'Naples|IT': 'Naples', 'Turin|IT': 'Turin', 'Florence|IT': 'Florence', 'Venice|IT': 'Venise',
  'Genoa|IT': 'Gênes', 'Bologna|IT': 'Bologne', 'Padova|IT': 'Padoue', 'Padua|IT': 'Padoue', 'Verona|IT': 'Vérone', 'Pisa|IT': 'Pise',
  'Siena|IT': 'Sienne', 'Syracuse|IT': 'Syracuse', 'Palermo|IT': 'Palerme', 'Catania|IT': 'Catane', 'Mantova|IT': 'Mantoue',
  'Ferrara|IT': 'Ferrare', 'Ravenna|IT': 'Ravenne', 'Perugia|IT': 'Pérouse', 'Bergamo|IT': 'Bergame', 'Trieste|IT': 'Trieste',
  'Athens|GR': 'Athènes', 'Thessaloniki|GR': 'Thessalonique', 'Heraklion|GR': 'Héraklion', 'Rhodes|GR': 'Rhodes', 'Corfu|GR': 'Corfou',
  'Istanbul|TR': 'Istanbul', 'Izmir|TR': 'Izmir', 'Ankara|TR': 'Ankara',
  'Warsaw|PL': 'Varsovie', 'Krakow|PL': 'Cracovie', 'Kraków|PL': 'Cracovie', 'Gdańsk|PL': 'Gdańsk', 'Wrocław|PL': 'Wrocław',
  'Prague|CZ': 'Prague', 'Bratislava|SK': 'Bratislava', 'Budapest|HU': 'Budapest', 'Bucharest|RO': 'Bucarest',
  'Sofia|BG': 'Sofia', 'Belgrade|RS': 'Belgrade', 'Zagreb|HR': 'Zagreb', 'Split|HR': 'Split', 'Dubrovnik|HR': 'Dubrovnik',
  'Ljubljana|SI': 'Ljubljana', 'Copenhagen|DK': 'Copenhague', 'Stockholm|SE': 'Stockholm', 'Gothenburg|SE': 'Göteborg',
  'Oslo|NO': 'Oslo', 'Bergen|NO': 'Bergen', 'Helsinki|FI': 'Helsinki', 'Reykjavik|IS': 'Reykjavik', 'Tallinn|EE': 'Tallinn',
  'Riga|LV': 'Riga', 'Vilnius|LT': 'Vilnius', 'Moscow|RU': 'Moscou', 'Saint Petersburg|RU': 'Saint-Pétersbourg',
  'Kyiv|UA': 'Kyiv', 'Valletta|MT': 'La Valette', 'Nicosia|CY': 'Nicosie', 'Luxembourg|LU': 'Luxembourg', 'Monaco|MC': 'Monaco',
  'Andorra la Vella|AD': 'Andorre-la-Vieille',
  'Marrakesh|MA': 'Marrakech', 'Fes|MA': 'Fès', 'Fez|MA': 'Fès', 'Tangier|MA': 'Tanger', 'Meknes|MA': 'Meknès', 'Casablanca|MA': 'Casablanca',
  'Rabat|MA': 'Rabat', 'Agadir|MA': 'Agadir', 'Essaouira|MA': 'Essaouira', 'Algiers|DZ': 'Alger', 'Oran|DZ': 'Oran',
  'Tunis|TN': 'Tunis', 'Cairo|EG': 'Le Caire', 'Alexandria|EG': 'Alexandrie', 'Luxor|EG': 'Louxor', 'Dakar|SN': 'Dakar',
  'Cape Town|ZA': 'Le Cap', 'Johannesburg|ZA': 'Johannesburg',
  'New York City|US': 'New York', 'New Orleans|US': 'La Nouvelle-Orléans', 'Philadelphia|US': 'Philadelphie',
  'Los Angeles|US': 'Los Angeles', 'San Francisco|US': 'San Francisco', 'Washington, D.C.|US': 'Washington',
  'Montreal|CA': 'Montréal', 'Quebec|CA': 'Québec', 'Québec|CA': 'Québec', 'Mexico City|MX': 'Mexico', 'Havana|CU': 'La Havane',
  'Rio de Janeiro|BR': 'Rio de Janeiro', 'São Paulo|BR': 'São Paulo', 'Buenos Aires|AR': 'Buenos Aires', 'Lima|PE': 'Lima',
  'Bogotá|CO': 'Bogota', 'Santiago|CL': 'Santiago du Chili', 'Cusco|PE': 'Cuzco',
  'Beijing|CN': 'Pékin', 'Shanghai|CN': 'Shanghai', 'Hong Kong|HK': 'Hong Kong', 'Nanjing|CN': 'Nankin', 'Canton|CN': 'Canton',
  'Guangzhou|CN': 'Canton', 'Tokyo|JP': 'Tokyo', 'Kyoto|JP': 'Kyoto', 'Osaka|JP': 'Osaka', 'Seoul|KR': 'Séoul',
  'Bangkok|TH': 'Bangkok', 'Singapore|SG': 'Singapour', 'Hanoi|VN': 'Hanoï', 'Ho Chi Minh City|VN': 'Hô Chi Minh-Ville',
  'New Delhi|IN': 'New Delhi', 'Delhi|IN': 'Delhi', 'Mumbai|IN': 'Bombay', 'Kolkata|IN': 'Calcutta', 'Jerusalem|IL': 'Jérusalem',
  'Damascus|SY': 'Damas', 'Beirut|LB': 'Beyrouth', 'Tehran|IR': 'Téhéran', 'Dubai|AE': 'Dubaï', 'Abu Dhabi|AE': 'Abou Dabi',
  'Doha|QA': 'Doha', 'Sydney|AU': 'Sydney', 'Melbourne|AU': 'Melbourne', 'Wellington|NZ': 'Wellington'
};
const list = cities.filter(c => c.population >= 0).sort((a, b) => b.population - a.population);
const seen = new Set();
const lines = [];
for (const c of list) {
  const [lon, lat] = c.loc.coordinates;
  const key = `${c.name}|${c.country}`;
  const dedup = `${key}|${lat.toFixed(1)}|${lon.toFixed(1)}`;
  if (seen.has(dedup)) continue;
  seen.add(dedup);
  const fr = FR[key] && FR[key] !== c.name ? FR[key] : '';
  // nom|nom français|pays|lat|lon
  lines.push([c.name, fr, c.country, lat.toFixed(3), lon.toFixed(3)].join('|'));
}
fs.writeFileSync(`${OUT}/villes.txt`, lines.join('\n'));
console.log('villes', lines.length, (fs.statSync(`${OUT}/villes.txt`).size / 1024).toFixed(0) + ' Ko');
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(`${OUT}/${f}`).size / 1024).toFixed(0) + ' Ko');
