/* Odyssée — chiffrement de la sauvegarde : AES-GCM 256 bits, clé tirée du mot de passe (PBKDF2-SHA-256, 310 000 tours) */
'use strict';
(() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ITER = 310000;
  const K = Od.crypto = {
    alea: n => crypto.getRandomValues(new Uint8Array(n)),
    async cle(mdp, sel, iter = ITER) {
      const base = await crypto.subtle.importKey('raw', enc.encode(mdp), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    async chiffrer(cle, octets) {
      const iv = K.alea(12);
      return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, octets)) };
    },
    async dechiffrer(cle, b) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv }, cle, b.ct)); },
    texte: o => enc.encode(JSON.stringify(o)),
    objet: u => JSON.parse(dec.decode(u)),
    b64: u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); },
    deB64: s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  };
})();
