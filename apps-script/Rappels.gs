/**
 * Odyssée — e-mail de rappel pour l'alarme de valise.
 * L'appli envoie ici, pour chaque voyage, l'heure de l'alarme et ce qui n'est pas encore coché.
 * Toutes les 15 minutes, « verifier » envoie l'e-mail des alarmes arrivées à l'heure, depuis ton Gmail, à toi-même.
 * Installation : voir LISEZMOI.md (même dossier).
 */
const P = PropertiesService.getScriptProperties();
const LIEN_OK = /^https:\/\/chrissorbadere\.github\.io\/Odyssee\/docs\/ouvrir\.html\?v=[\w-]{1,60}$/;

/** À lancer UNE fois depuis l'éditeur (bouton Exécuter) : crée le jeton et le déclencheur toutes les 15 min. */
function installer() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'verifier').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('verifier').timeBased().everyMinutes(15).create();
  if (!P.getProperty('JETON')) P.setProperty('JETON', Utilities.getUuid());
  Logger.log('Jeton à copier dans Odyssée (Réglages › E-mail de rappel) : ' + P.getProperty('JETON'));
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return reponse({ ok: false, erreur: 'format' }); }
  const jeton = P.getProperty('JETON');
  if (!jeton || !d || d.jeton !== jeton) return reponse({ ok: false, erreur: 'jeton' });
  if (d.action === 'test') {
    envoyer({ titre: 'Test', manquants: ['Exemple d’objet à vérifier'], total: 1, lien: '' }, true);
    return reponse({ ok: true });
  }
  if (typeof d.id !== 'string' || !/^[\w-]{1,60}$/.test(d.id)) return reponse({ ok: false, erreur: 'identifiant' });
  const cle = 'r:' + d.id;
  if (d.action === 'annuler') { P.deleteProperty(cle); return reponse({ ok: true }); }
  if (d.action === 'programmer') {
    const quand = Date.parse(d.quand);
    if (!quand) return reponse({ ok: false, erreur: 'date' });
    let manquants = (Array.isArray(d.manquants) ? d.manquants : []).map(x => String(x).slice(0, 100));
    const r = { titre: String(d.titre || 'Voyage').slice(0, 100), quand, total: +d.total || 0, lien: LIEN_OK.test(d.lien || '') ? d.lien : '', manquants };
    while (JSON.stringify(r).length > 8500 && r.manquants.length) r.manquants.pop(); // limite d'une propriété : 9 Ko
    if (r.manquants.length < manquants.length) r.coupe = manquants.length - r.manquants.length;
    P.setProperty(cle, JSON.stringify(r));
    return reponse({ ok: true });
  }
  return reponse({ ok: false, erreur: 'action' });
}

/** Déclencheur toutes les 15 min : envoie les rappels arrivés à l'heure (ignorés s'ils ont plus de 2 jours de retard). */
function verifier() {
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(20000)) return;
  try {
    const tout = P.getProperties(), maintenant = Date.now();
    Object.keys(tout).filter(k => k.indexOf('r:') === 0).forEach(k => {
      let r; try { r = JSON.parse(tout[k]); } catch (x) { P.deleteProperty(k); return; }
      if (r.quand > maintenant) return;
      P.deleteProperty(k);
      if (maintenant - r.quand < 2 * 86400000) envoyer(r, false);
    });
  } finally { verrou.releaseLock(); }
}

function envoyer(r, test) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = r.manquants.length + (r.coupe || 0);
  const sujet = (test ? '[Test] ' : '') + 'Valise · ' + r.titre + ' : ' + n + (n > 1 ? ' éléments à vérifier' : ' élément à vérifier');
  const liste = r.manquants.map(t => '<li>' + esc(t) + '</li>').join('') + (r.coupe ? '<li>… et ' + r.coupe + ' autres</li>' : '');
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#1a1a2e">'
    + '<p>Alarme de valise pour <b>' + esc(r.titre) + '</b>. Pas encore coché' + (r.total ? ' (' + n + ' sur ' + r.total + ')' : '') + ' :</p>'
    + '<ul>' + liste + '</ul>'
    + (r.lien ? '<p><a href="' + esc(r.lien) + '" style="display:inline-block;padding:10px 18px;background:#f4c46b;color:#1a1406;border-radius:20px;text-decoration:none;font-weight:bold">Ouvrir la valise dans Odyssée</a></p>' : '')
    + '<p style="color:#888;font-size:12px">État au dernier envoi de l’appli : ce que tu as coché hors connexion n’apparaît pas ici.</p></div>';
  const texte = 'Alarme de valise pour ' + r.titre + '. Pas encore coché :\n- ' + r.manquants.join('\n- ') + (r.lien ? '\n\nOuvrir : ' + r.lien : '');
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: sujet, body: texte, htmlBody: html, name: 'Odyssée' });
}

function reponse(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
