// Exports des présences en Excel (.xlsx) et en PDF, pour une séance, une période ou tout l'historique.
// Les fichiers sont fabriqués dans l'application (pas de fenêtre d'impression) puis enregistrés :
// téléchargement dans le navigateur, dossier Documents/MyChord et partage sur l'APK Android,
// dossier Téléchargements sur l'application de bureau.
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import mychordMark from './assets/mychord-mark.png';
import { isAndroidApp, isDesktopApp } from './platform';
import { formatLongDate, sessionCounts, sortSessionsDesc, timeRange } from './views/utils';

const STATUS_TEXT = {
  ontime: 'Présent à l’heure', late: 'Présent en retard', justified: 'Absent justifié', unjustified: 'Absent non justifié',
};
const STATUS_COLOR = { ontime: [15, 140, 100], late: [196, 110, 20], justified: [105, 70, 210], unjustified: [200, 45, 55] };

const statusOf = (session, id) => {
  const s = session.attendances?.[id];
  if (s === 'present') return session.punctuality?.[id] === 'late' ? 'late' : 'ontime';
  return s === 'justified' || s === 'unjustified' ? s : null;
};

// Lignes pointées d'une séance : membres connus, puis anciens membres supprimés depuis.
const sessionRows = (session, members) => {
  const byId = new Map(members.map(m => [m.id, m]));
  return Object.keys(session.attendances || {})
    .filter(id => session.attendances[id])
    .map(id => {
      const m = byId.get(id);
      const status = statusOf(session, id);
      return { name: m?.name || 'Ancien membre', pupitre: m?.pupitre || '—', status, statusText: STATUS_TEXT[status] || 'Non renseigné', comment: session.comments?.[id] || '' };
    })
    .sort((a, b) => a.pupitre.localeCompare(b.pupitre, 'fr') || a.name.localeCompare(b.name, 'fr'));
};

const memberTotals = (sessions, members) => members.map(member => {
  const t = { name: member.name, pupitre: member.pupitre || '—', ontime: 0, late: 0, justified: 0, unjustified: 0 };
  sessions.forEach(s => { const st = statusOf(s, member.id); if (st) t[st] += 1; });
  const total = t.ontime + t.late + t.justified + t.unjustified;
  t.total = total;
  t.rate = total ? Math.round(((t.ontime + t.late) / total) * 100) : null;
  return t;
}).filter(t => t.total > 0).sort((a, b) => a.pupitre.localeCompare(b.pupitre, 'fr') || a.name.localeCompare(b.name, 'fr'));

const rateOf = c => (c.recorded ? `${Math.round((c.present / c.recorded) * 100)} %` : '—');
const today = () => new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export const safeFileName = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'export';

// ---------- Excel ----------
function buildWorkbook({ sessions, members, orgName, title, periodLabel }) {
  const ordered = sortSessionsDesc(sessions);
  const wb = XLSX.utils.book_new();

  const summary = [
    [`${orgName} : ${title}`],
    [`Période : ${periodLabel} · ${ordered.length} séance${ordered.length > 1 ? 's' : ''} · édité le ${today()} avec MyChord`],
    [],
    ['Date', 'Activité', 'Horaire', 'Lieu', 'À l’heure', 'Retards', 'Absences justifiées', 'Absences non justifiées', 'Taux de présence'],
    ...ordered.map(s => { const c = sessionCounts(s); return [s.date || '', s.activityName || 'Séance', timeRange(s), s.location || '', c.onTime, c.late, c.justified, c.unjustified, rateOf(c)]; }),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summary);
  ws1['!cols'] = [12, 28, 16, 26, 10, 9, 12, 14, 12].map(wch => ({ wch }));
  ws1['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Séances');

  const detail = [['Date', 'Activité', 'Nom', 'Pupitre', 'Statut', 'Commentaire']];
  ordered.forEach(s => sessionRows(s, members).forEach(r => detail.push([s.date || '', s.activityName || 'Séance', r.name, r.pupitre, r.statusText, r.comment])));
  const ws2 = XLSX.utils.aoa_to_sheet(detail);
  ws2['!cols'] = [12, 28, 26, 16, 22, 34].map(wch => ({ wch }));
  ws2['!autofilter'] = { ref: `A1:F${detail.length}` };
  XLSX.utils.book_append_sheet(wb, ws2, 'Détail');

  if (ordered.length > 1) {
    const totals = [['Membre', 'Pupitre', 'À l’heure', 'Retards', 'Absences justifiées', 'Absences non justifiées', 'Taux de présence'],
      ...memberTotals(ordered, members).map(t => [t.name, t.pupitre, t.ontime, t.late, t.justified, t.unjustified, t.rate === null ? '—' : `${t.rate} %`])];
    const ws3 = XLSX.utils.aoa_to_sheet(totals);
    ws3['!cols'] = [26, 16, 10, 9, 12, 14, 12].map(wch => ({ wch }));
    ws3['!autofilter'] = { ref: `A1:G${totals.length}` };
    XLSX.utils.book_append_sheet(wb, ws3, 'Bilan par membre');
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ---------- PDF ----------
const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob);
});
async function loadImage(url) {
  if (!url) return null;
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(url, { signal: ctrl.signal }); clearTimeout(timer);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!/^image\/(png|jpe?g)$/i.test(blob.type)) return null;
    const dataUrl = await toDataUrl(blob);
    const size = await new Promise(resolve => {
      const img = new Image(); img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight }); img.onerror = () => resolve(null); img.src = dataUrl;
    });
    return size ? { dataUrl, ...size, type: /png/i.test(blob.type) ? 'PNG' : 'JPEG' } : null;
  } catch (_) { return null; }
}

const VIOLET = [91, 63, 208];
const INK = [28, 26, 38];
const MUTED = [110, 108, 122];

async function buildPdf({ sessions, members, orgName, orgLogo, title, periodLabel }) {
  const ordered = sortSessionsDesc(sessions);
  const [choirLogo, appMark] = await Promise.all([loadImage(orgLogo), loadImage(mychordMark)]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight();
  const M = 14;

  // En-tête : logo du chœur (ou de MyChord), nom du chœur, titre et période.
  const logo = choirLogo || appMark;
  let x = M;
  if (logo) {
    const box = 18; const r = Math.min(box / logo.w, box / logo.h);
    doc.addImage(logo.dataUrl, logo.type, M + (box - logo.w * r) / 2, 12 + (box - logo.h * r) / 2, logo.w * r, logo.h * r);
    x = M + box + 5;
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...INK);
  doc.text(orgName, x, 19);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...MUTED);
  doc.text(`${title} · ${periodLabel}`, x, 25.5, { maxWidth: W - x - M });
  doc.setDrawColor(...VIOLET); doc.setLineWidth(0.6); doc.line(M, 34, W - M, 34);
  let y = 42;

  const head = [['Nom', 'Pupitre', 'Statut', 'Commentaire']];
  ordered.forEach((s, i) => {
    const c = sessionCounts(s);
    if (y > H - 50) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...INK);
    doc.text(s.activityName || 'Séance', M, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...MUTED);
    doc.text([formatLongDate(s), timeRange(s), s.location].filter(Boolean).join(' · '), M, y + 5.5);
    // Compteurs en couleur, sur une ligne.
    let cx = M; const cy = y + 11.5;
    [['ontime', `${c.onTime} à l’heure`], ['late', `${c.late} en retard`], ['justified', `${c.justified} ${c.justified > 1 ? 'absences justifiées' : 'absence justifiée'}`], ['unjustified', `${c.unjustified} non ${c.unjustified > 1 ? 'justifiées' : 'justifiée'}`]].forEach(([k, label]) => {
      doc.setTextColor(...STATUS_COLOR[k]); doc.setFont('helvetica', 'bold'); doc.text(label, cx, cy);
      cx += doc.getTextWidth(label) + 6;
    });
    const rows = sessionRows(s, members);
    autoTable(doc, {
      startY: y + 15,
      head,
      body: rows.length ? rows.map(r => [r.name, r.pupitre, r.statusText, r.comment]) : [['Aucun membre pointé', '', '', '']],
      margin: { left: M, right: M, bottom: 18 },
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 }, textColor: INK, lineColor: [226, 224, 236], lineWidth: { bottom: 0.2 } },
      headStyles: { fillColor: [59, 44, 134], textColor: 255, fontStyle: 'bold', lineWidth: 0 },
      alternateRowStyles: { fillColor: [247, 246, 252] },
      columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 34 }, 2: { cellWidth: 40 } },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 2 && rows[data.row.index]) {
          const color = STATUS_COLOR[rows[data.row.index].status];
          if (color) { data.cell.styles.textColor = color; data.cell.styles.fontStyle = 'bold'; }
        }
      },
    });
    y = doc.lastAutoTable.finalY + (i === ordered.length - 1 ? 8 : 12);
  });

  if (ordered.length > 1) {
    const totals = memberTotals(ordered, members);
    if (y > H - 50) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...INK);
    doc.text('Bilan par membre', M, y);
    autoTable(doc, {
      startY: y + 4,
      head: [['Membre', 'Pupitre', 'À l’heure', 'Retards', 'Abs. just.', 'Abs. non just.', 'Présence']],
      body: totals.map(t => [t.name, t.pupitre, t.ontime, t.late, t.justified, t.unjustified, t.rate === null ? '—' : `${t.rate} %`]),
      margin: { left: M, right: M, bottom: 18 },
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2.2, textColor: INK, lineColor: [226, 224, 236], lineWidth: { bottom: 0.2 } },
      headStyles: { fillColor: [59, 44, 134], textColor: 255, fontStyle: 'bold', lineWidth: 0 },
      alternateRowStyles: { fillColor: [247, 246, 252] },
      columnStyles: { 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'right', fontStyle: 'bold' } },
    });
  }

  // Pied de page : « Généré par MyChord », date d'édition, numéro de page.
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 224, 236); doc.setLineWidth(0.2); doc.line(M, H - 13, W - M, H - 13);
    let fx = M;
    if (appMark) { const h = 4; const w = (appMark.w / appMark.h) * h; doc.addImage(appMark.dataUrl, appMark.type, M, H - 10.6, w, h); fx = M + w + 2; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...VIOLET);
    doc.text('Généré par MyChord', fx, H - 7.5);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...MUTED);
    doc.text(`Édité le ${today()}`, W / 2, H - 7.5, { align: 'center' });
    doc.text(`Page ${p} / ${pages}`, W - M, H - 7.5, { align: 'right' });
  }
  return doc.output('blob');
}

// ---------- Enregistrement ----------
const blobToBase64 = async (blob) => (await toDataUrl(blob)).split(',')[1];

async function saveFile(blob, fileName) {
  if (isDesktopApp()) {
    const invoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
    const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
    const path = await invoke('save_download', { name: fileName, data: bytes });
    return { message: 'Fichier enregistré dans Téléchargements', detail: path };
  }
  if (isAndroidApp()) {
    const data = await blobToBase64(blob);
    let saved; let where;
    try {
      saved = await Filesystem.writeFile({ path: `MyChord/${fileName}`, data, directory: Directory.Documents, recursive: true });
      where = 'Documents/MyChord';
    } catch (_) {
      saved = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache, recursive: true });
    }
    // Feuille de partage du téléphone : ouvrir avec Excel ou un lecteur PDF, envoyer, enregistrer ailleurs.
    try { await Share.share({ title: fileName, dialogTitle: 'Ouvrir ou envoyer le fichier', files: [saved.uri] }); } catch (_) { /* fermée sans choix */ }
    return { message: where ? `Fichier enregistré dans ${where}` : 'Fichier prêt', detail: fileName };
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { message: 'Fichier téléchargé', detail: fileName };
}

/**
 * format : 'xlsx' | 'pdf' ; sessions : séances à exporter ; title : « Historique des présences » ou nom de la séance.
 * Renvoie { message, detail } pour la pastille de confirmation.
 */
export async function exportAttendance({ format, sessions, members, orgName, orgLogo, title, periodLabel, fileStem }) {
  const args = { sessions, members, orgName, orgLogo, title, periodLabel };
  const blob = format === 'pdf' ? await buildPdf(args) : buildWorkbook(args);
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `MyChord_${safeFileName(fileStem || title)}_${stamp}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
  return saveFile(blob, fileName);
}

export const __test = { sessionRows, memberTotals, buildWorkbook, buildPdf };
