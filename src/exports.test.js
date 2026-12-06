import * as XLSX from 'xlsx';
import { __test, safeFileName } from './exports';

jest.mock('@capacitor/filesystem', () => ({ Filesystem: {}, Directory: {} }));
jest.mock('@capacitor/share', () => ({ Share: {} }));
// Le PDF est vérifié dans un vrai navigateur (voir RAPPORT_VALIDATION.md) ; ici seulement le classeur.
jest.mock('jspdf', () => ({ jsPDF: function jsPDF() {} }));
jest.mock('jspdf-autotable', () => ({ autoTable: () => {} }));

const members = [
  { id: 'a', name: 'Adja Konaté', pupitre: 'Soprano' },
  { id: 'b', name: 'Boureima Zongo', pupitre: 'Basse' },
  { id: 'c', name: 'Karl Méda', pupitre: 'Maître de chœur' },
];
const sessions = [
  { id: 's1', date: '2026-11-20', activityName: 'Concert', startTime: '20:00', endTime: '22:00', location: 'Cathédrale',
    attendances: { a: 'present', b: 'present', c: 'justified' }, punctuality: { b: 'late' }, comments: { c: 'Déplacement' } },
  { id: 's2', date: '2026-11-27', activityName: 'Répétition', startTime: '19:00', endTime: '21:00', location: 'Salle',
    attendances: { a: 'unjustified', b: 'present', old: 'present' }, punctuality: {} },
];

const readBlob = (blob) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(new Uint8Array(r.result)); r.readAsArrayBuffer(blob); });

test('lignes d’une séance : statut lisible, commentaire, ancien membre', () => {
  const rows = __test.sessionRows(sessions[1], members);
  expect(rows.map(r => [r.name, r.statusText])).toEqual([
    ['Ancien membre', 'Présent à l’heure'], ['Boureima Zongo', 'Présent à l’heure'], ['Adja Konaté', 'Absent non justifié'],
  ]);
  expect(__test.sessionRows(sessions[0], members).find(r => r.name === 'Karl Méda').comment).toBe('Déplacement');
});

test('bilan par membre sur plusieurs séances', () => {
  const t = __test.memberTotals(sessions, members);
  expect(t.find(x => x.name === 'Boureima Zongo')).toMatchObject({ ontime: 1, late: 1, rate: 100 });
  expect(t.find(x => x.name === 'Adja Konaté')).toMatchObject({ ontime: 1, unjustified: 1, rate: 50 });
});

test('classeur Excel : trois feuilles, séances de la plus récente à la plus ancienne', async () => {
  const blob = __test.buildWorkbook({ sessions, members, orgName: 'Grand Chœur Polyphonique', title: 'Historique des présences', periodLabel: 'novembre 2026' });
  const wb = XLSX.read(await readBlob(blob), { type: 'array' });
  expect(wb.SheetNames).toEqual(['Séances', 'Détail', 'Bilan par membre']);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['Séances'], { header: 1 });
  expect(rows[0][0]).toBe('Grand Chœur Polyphonique : Historique des présences');
  expect(rows[4].slice(0, 2)).toEqual(['2026-11-27', 'Répétition']);
  expect(rows[5].slice(4, 9)).toEqual([1, 1, 1, 0, '67 %']);
});

test('une seule séance : pas de feuille de bilan', async () => {
  const blob = __test.buildWorkbook({ sessions: [sessions[0]], members, orgName: 'Chœur', title: 'Concert', periodLabel: 'la séance' });
  const wb = XLSX.read(await readBlob(blob), { type: 'array' });
  expect(wb.SheetNames).toEqual(['Séances', 'Détail']);
});

test('nom de fichier sans accents ni caractères spéciaux', () => {
  expect(safeFileName('Répétition « Noël » 2026/11')).toBe('Repetition_Noel_2026_11');
  expect(safeFileName('')).toBe('export');
});
