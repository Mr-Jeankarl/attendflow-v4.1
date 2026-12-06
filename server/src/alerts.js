import { HttpError, json, readJson } from './http.js';

const validIds = (value) => {
  if (!Array.isArray(value) || value.length > 500) throw new HttpError(400, 'invalid_alert_ids', '500 alertes au plus par requête.');
  const ids = [...new Set(value)];
  if (ids.some(id => typeof id !== 'string' || id.length < 1 || id.length > 200 || !/^[A-Za-z0-9:_-]+$/.test(id))) {
    throw new HttpError(400, 'invalid_alert_ids');
  }
  return ids;
};

export const handleGetAlertReads = async (env, ctx) => {
  const { results } = await env.DB.prepare('SELECT alert_id FROM alert_reads WHERE user_id = ? ORDER BY read_at DESC LIMIT 1000')
    .bind(ctx.user.id).all();
  return json({ readIds: results.map(row => row.alert_id) });
};

export const handleSaveAlertReads = async (env, ctx, request) => {
  const body = await readJson(request);
  const ids = validIds(body.readIds);
  if (!ids.length) return json({ ok: true, saved: 0 });
  const now = new Date().toISOString();
  const statements = ids.map(id => env.DB.prepare(`INSERT INTO alert_reads (user_id, alert_id, read_at)
    VALUES (?, ?, ?) ON CONFLICT(user_id, alert_id) DO UPDATE SET read_at = excluded.read_at`)
    .bind(ctx.user.id, id, now));
  await env.DB.batch(statements);
  return json({ ok: true, saved: ids.length });
};
