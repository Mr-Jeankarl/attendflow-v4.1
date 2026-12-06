// Correspondances entre les noms affichés et les identifiants de l'API.
export const PUPITRE_IDS = { Soprano: 'soprano', Alto: 'alto', 'Ténor': 'tenor', Basse: 'basse', Instrumentistes: 'instrumentistes', 'Maître de chœur': 'maitre' };
export const SECTION_IDS = { 'Bobo-Dioulasso': 'bobo', Ouagadougou: 'ouaga' };
const invert = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
export const PUPITRE_NAMES = invert(PUPITRE_IDS);
export const SECTION_NAMES = invert(SECTION_IDS);
export const pupitreId = (name) => PUPITRE_IDS[name] || null;
export const sectionId = (name) => SECTION_IDS[name] || null;
