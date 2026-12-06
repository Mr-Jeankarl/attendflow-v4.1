// Réponses JSON, erreurs, CORS et validation de champs.

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const allowedOrigins = (env) =>
  (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

export const resolveAllowedOrigin = (env, candidate) => {
  const origin = typeof candidate === 'string' ? candidate.trim().replace(/\/+$/, '') : '';
  const allowed = allowedOrigins(env);
  if (origin && (allowed.includes('*') || allowed.includes(origin))) return origin;
  return allowed.find(o => o !== '*' && o.startsWith('https://') && o !== 'https://localhost')
    || allowed.find(o => o !== '*')
    || '';
};

export const corsHeaders = (env, request) => {
  const origin = request.headers.get('Origin') || '';
  const allowed = allowedOrigins(env);
  let allow = '';
  if (allowed.includes('*')) allow = origin || '*';
  else if (allowed.includes(origin)) allow = origin;
  // Origine non autorisée : pas d'en-tête Allow-Origin, le navigateur bloque la réponse.
  return {
    ...(allow ? { 'Access-Control-Allow-Origin': allow } : {}),
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
};

export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    ...headers,
  },
});

export const readJson = async (request, maxBytes = 512 * 1024) => {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > maxBytes) throw new HttpError(413, 'payload_too_large');
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'payload_too_large');
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'invalid_json'); }
};

export const nowIso = () => new Date().toISOString();

// Chaîne optionnelle ou obligatoire, bornée en longueur, éventuellement filtrée par motif.
export const str = (value, field, { max = 200, required = false, pattern } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, 'invalid_field', `${field} est obligatoire`, { field });
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, 'invalid_field', `${field} doit être un texte`, { field });
  const trimmed = value.trim();
  if (required && !trimmed) throw new HttpError(400, 'invalid_field', `${field} est obligatoire`, { field });
  if (trimmed.length > max) throw new HttpError(400, 'invalid_field', `${field} est trop long`, { field });
  if (pattern && trimmed && !pattern.test(trimmed)) throw new HttpError(400, 'invalid_field', `${field} a un format invalide`, { field });
  return trimmed || null;
};

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
