// Contrôle des droits côté serveur.
// Un droit « x » vaut pour tout le chœur ; « x:pupitre » est limité au pupitre
// et, lorsqu'il est défini sur le rôle, à la section de l'utilisateur.
import { HttpError } from './http.js';

export const scopeOf = (ctx, permission) => {
  if ((ctx.roles || []).some(role => role.role_id === 'superadmin')) return 'all';
  if (ctx.permissions.includes(permission)) return 'all';
  if (ctx.permissions.includes(`${permission}:section`)) return 'section';
  if (ctx.permissions.includes(`${permission}:pupitre`)) return 'pupitre';
  return null;
};

export const can = (ctx, permission, { pupitre, section } = {}) => {
  const scope = scopeOf(ctx, permission);
  if (scope === 'all') return true;
  if (scope === 'section') {
    if (section === undefined || section === null) return false;
    const roleSections = (ctx.roles || []).filter(role => role.role_id === 'chef').map(role => role.section_id).filter(Boolean);
    const allowedSections = roleSections.length ? roleSections : [ctx.member?.section_id].filter(Boolean);
    return allowedSections.includes(section);
  }
  if (scope !== 'pupitre' || !ctx.pupitre || (pupitre !== undefined && pupitre !== ctx.pupitre)) return false;
  if (section === undefined || section === null) return true;
  const scopedChefRoles = (ctx.roles || []).filter(role => role.role_id === 'chef' && role.pupitre_id === ctx.pupitre);
  // Une section NULL sur le rôle signifie que le chef couvre ce pupitre dans
  // les deux sections ; sinon, la section doit correspondre exactement.
  return scopedChefRoles.length === 0 || scopedChefRoles.some(role => !role.section_id || role.section_id === section);
};

export const requirePerm = (ctx, permission, options) => {
  if (!can(ctx, permission, options)) throw new HttpError(403, 'forbidden', `Droit requis : ${permission}`);
};

// Droit exigé sur tout le chœur : la variante « :pupitre » ne suffit pas.
export const requireFull = (ctx, permission) => {
  if (scopeOf(ctx, permission) !== 'all') throw new HttpError(403, 'forbidden', `Droit requis : ${permission} (tout le chœur)`);
};

// Retire d'une fiche membre ce que l'appelant n'a pas le droit de voir.
export const redactMember = (ctx, member) => {
  if (member.id === ctx.member?.id) return member;
  if (can(ctx, 'contacts.read', { pupitre: member.pupitre_id, section: member.section_id })) return member;
  const { phone: _p, email: _e, address: _a, notes: _n, ...rest } = member;
  return rest;
};

// Un statut de présence est-il visible pour l'appelant ?
export const canSeeAttendance = (ctx, memberPupitre, memberSection, memberId) => {
  if (memberId && memberId === ctx.member?.id) return true;
  return can(ctx, 'attendance.read', { pupitre: memberPupitre, section: memberSection });
};
