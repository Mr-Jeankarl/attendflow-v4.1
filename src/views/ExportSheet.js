// Feuille d'export : choix de la période (préréglages ou dates précises), puis Excel ou PDF.
// Pour une séance seule, la période est fixée et seuls les deux formats sont proposés.
import React, { useMemo, useState } from 'react';
import { Sheet } from './Pickers';
import { DateField } from './Pickers';
import { LineIcon } from './LineIcons';
import { EXPORT_PERIODS, periodRange, sessionsInRange } from './utils';

export default function ExportSheet({ sessions, single = null, closing, onClose, onExport }) {
  // Période proposée d'emblée : la plus courte qui contient au moins une séance.
  const [period, setPeriod] = useState(() => (single ? 'all'
    : ['month', '30', '90', 'year'].find(key => sessionsInRange(sessions || [], periodRange(key)).length) || 'all'));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const range = useMemo(() => periodRange(period, { from, to }), [period, from, to]);
  const list = useMemo(() => (single ? [single] : sessionsInRange(sessions, range)), [single, sessions, range]);

  const run = async (format) => {
    setBusy(format); setError('');
    try {
      await onExport(format, list, single ? 'la séance' : range.label);
    } catch (e) {
      setError(e?.message ? `L’export a échoué : ${e.message}` : 'L’export a échoué.');
    } finally { setBusy(''); }
  };

  return (
    <Sheet title="Exporter les présences" onClose={onClose} closing={closing}>
      <span className="mc-sheet-grip" aria-hidden="true" />
      <div className="mc-export-sheet">
        <h3>{single ? `Exporter « ${single.activityName || 'Séance'} »` : 'Exporter les présences'}</h3>
        {!single && (
          <>
            <p className="mc-export-label">Période</p>
            <div className="mc-export-periods" role="radiogroup" aria-label="Période">
              {EXPORT_PERIODS.map(([key, label]) => (
                <button key={key} type="button" role="radio" aria-checked={period === key} className={period === key ? 'active' : ''} onClick={() => setPeriod(key)}>{label}</button>
              ))}
            </div>
            {period === 'custom' && (
              <div className="mc-export-dates">
                <label><span>Du</span><DateField value={from} onChange={setFrom} label="Du" /></label>
                <label><span>Au</span><DateField value={to} onChange={setTo} label="Au" /></label>
              </div>
            )}
          </>
        )}
        <p className="mc-export-count" aria-live="polite">
          {list.length
            ? <><strong>{list.length} séance{list.length > 1 ? 's' : ''}</strong>{single ? '' : ` · ${range.label}`}</>
            : 'Aucune séance sur cette période.'}
        </p>
        {error && <p className="mc-export-error" role="alert">{error}</p>}
        <div className="mc-export-actions">
          <button type="button" className="mc-export-btn xlsx" disabled={!list.length || !!busy} onClick={() => run('xlsx')}>
            <LineIcon name="sheet" size={20} /><span>{busy === 'xlsx' ? 'Préparation…' : 'Excel'}</span>
          </button>
          <button type="button" className="mc-export-btn pdf" disabled={!list.length || !!busy} onClick={() => run('pdf')}>
            <LineIcon name="pdf" size={20} /><span>{busy === 'pdf' ? 'Préparation…' : 'PDF'}</span>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
