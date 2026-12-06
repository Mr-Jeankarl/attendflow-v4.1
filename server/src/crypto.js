// Mots de passe (PBKDF2-SHA256) et jetons de session.
const enc = new TextEncoder();
const ITERATIONS = 100000; // plafond accepté par le runtime Workers

const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const derive = async (password, salt, iterations) => {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
};

export const hashPassword = async (password) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toB64(salt)}$${toB64(bits)}`;
};

export const verifyPassword = async (password, stored) => {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  try {
    const parts = stored.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = Number(parts[1]);
    // Borner le coût lu depuis la base : une valeur corrompue ou manipulée ne
    // doit jamais pouvoir immobiliser le Worker avec des milliards d'itérations.
    if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 500000) return false;
    const salt = fromB64(parts[2]);
    const expected = fromB64(parts[3]);
    if (salt.length !== 16 || expected.length !== 32) return false;
    const bits = new Uint8Array(await derive(password, salt, iterations));
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
};


// Jeton opaque en base64url (32 octets aléatoires).
export const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return toB64(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

// Code de réinitialisation lisible (16 caractères, ~80 bits d'entropie).
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const randomResetCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = Array.from(bytes, b => CODE_ALPHABET[b & 31]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}-${chars.slice(12, 16).join('')}`;
};

export const normalizeResetCode = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

export const b64u = (buf) => toB64(buf).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const unb64u = (str) => fromB64(str.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - str.length % 4) % 4));

export const sha256 = async (text) => {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
};

// Comparaison de deux chaînes de même nature (empreintes hexadécimales) sans
// sortie anticipée : le temps de réponse ne révèle pas le premier écart.
export const constantTimeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const uuid = () => crypto.randomUUID();
