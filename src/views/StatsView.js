import React, { useMemo, useState } from 'react';
import { uiLocale } from '../i18n';
import {
  EXTRA_PUPITRES, MAIN_PUPITRES, PERIOD_OPTIONS, filterSessionsByPeriod, formatLongDate,
  parseSessionDate, sessionCounts, sortSessionsDesc,
} from './utils';
import EmptyState from '../components/EmptyState';

const pct = (part, total) => (total ? Math.round(part / total * 100) : null);
const fmtPct = (value) => (value === null ? '—' : `${value} %`);

export default function StatsView({ sessions, members }) {
  const [period, setPeriod] = useState('all');
  const [showAll, setShowAll] = useState(false);

  const data = useMemo(() => {
    const scoped = sortSessionsDesc(filterSessionsByPeriod(sessions, period)).reverse();
    const totals = { onTime: 0, late: 0, justified: 0, unjustified: 0, recorded: 0, present: 0 };
    const timeline = scoped.map(session => {
      const c = sessionCounts(session);
      Object.keys(totals).forEach(k => { totals[k] += c[k]; });
      return { session, rate: pct(c.present, c.recorded), counts: c };
    });

    const memberById = Object.fromEntries(members.map(m => [m.id, m]));
    const byPupitre = {};
    [...MAIN_PUPITRES, ...EXTRA_PUPITRES].forEach(p => { byPupitre[p] = { present: 0, recorded: 0 }; });
    const byMember = {};
    scoped.forEach(session => {
      Object.entries(session.attendances || {}).forEach(([id, status]) => {
        if (!status) return;
        const member = memberById[id];
        if (!member) return;
        const bucket = byPupitre[member.pupitre];
        if (bucket) { bucket.recorded += 1; if (status === 'present') bucket.present += 1; }
        byMember[id] = byMember[id] || { member, present: 0, recorded: 0 };
        byMember[id].recorded += 1;
        if (status === 'present') byMember[id].present += 1;
      });
    });
    const ranking = Object.values(byMember)
      .map(r => ({ ...r, rate: pct(r.present, r.recorded) }))
      .sort((a, b) => b.rate - a.rate || b.present - a.present || a.member.name.localeCompare(b.member.name, 'fr'));
    return { scoped, totals, timeline, byPupitre, ranking };
  }, [sessions, members, period]);

  const { scoped, totals, timeline, byPupitre, ranking } = data;
  const average = pct(totals.present, totals.recorded);
  const split = [
    ['À l’heure', totals.onTime, 'green'],
    ['Retards', totals.late, 'orange'],
    ['Justifiées', totals.justified, 'violet'],
    ['Non justifiées', totals.unjustified, 'red'],
  ];
  const pupitreRows = Object.entries(byPupitre).filter(([, v]) => v.recorded > 0);
  const visibleRanking = showAll ? ranking : ranking.slice(0, 5);

  return (
    <div className="stats-view mc-view">
      <div className="mc-heading">
        <div>
          <h2>Statistiques</h2>
        </div>
        <select className="mc-select" value={period} onChange={e => setPeriod(e.target.value)} aria-label="Période">
          {PERIOD_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {scoped.length === 0 ? (
        <EmptyState kind="stats" title="Pas encore de chiffres" text="Dès la première séance pointée sur cette période, les taux de présence et les graphiques s’afficheront ici." />
      ) : (
        <>
          <div className="mc-kpi-grid">
            <div className="mc-kpi"><span>Séances</span><strong>{scoped.length}</strong></div>
            <div className="mc-kpi"><span>Participation moyenne</span><strong>{fmtPct(average)}</strong></div>
            <div className="mc-kpi"><span>Retards</span><strong>{totals.late}</strong></div>
            <div className="mc-kpi"><span>Absences non justifiées</span><strong>{totals.unjustified}</strong></div>
          </div>

          <section className="mc-card">
            <h3>Taux de présence par séance</h3>
            <p className="mc-chart-note">Part des membres pointés présents (à l'heure ou en retard), séance par séance. Chaque barre porte le nom de l'activité et sa date.</p>
            <div className="mc-bars" role="list">
              {timeline.map(({ session, rate }) => (
                <div
                  key={session.id}
                  role="listitem"
                  className="mc-bar-col"
                  title={`${session.activityName || 'Séance'} · ${formatLongDate(session)} : ${fmtPct(rate)}`}
                  aria-label={`${session.activityName || 'Séance'}, ${formatLongDate(session)} : ${fmtPct(rate)}`}
                >
                  <span className="mc-bar-value">{rate === null ? '—' : `${rate} %`}</span>
                  <span className="mc-bar-track"><span className="mc-bar-fill" style={{ height: `${rate || 0}%` }} /></span>
                  <span className="mc-bar-label">
                    <b>{session.activityName || 'Séance'}</b>
                    {parseSessionDate(session)?.toLocaleDateString(uiLocale(), { day: '2-digit', month: '2-digit' }) || '?'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="mc-card">
            <h3>Répartition des statuts</h3>
            <div className="mc-split-bar" aria-hidden="true">
              {split.filter(([, v]) => v > 0).map(([label, value, color]) => (
                <span key={label} className={`mc-split ${color}`} style={{ flexGrow: value }} title={`${label} : ${value}`} />
              ))}
            </div>
            <ul className="mc-legend">
              {split.map(([label, value, color]) => (
                <li key={label}><span className={`mc-dot ${color}`} />{label}<strong>{value}</strong><small>{fmtPct(pct(value, totals.recorded))}</small></li>
              ))}
            </ul>
          </section>

          {pupitreRows.length > 0 && (
            <section className="mc-card">
              <h3>Assiduité par pupitre</h3>
              <ul className="mc-hbars">
                {pupitreRows.map(([pupitre, v]) => {
                  const rate = pct(v.present, v.recorded);
                  return (
                    <li key={pupitre} title={`${pupitre} : ${v.present} présences sur ${v.recorded} statuts`}>
                      <span className="mc-hbar-label">{pupitre}</span>
                      <span className="mc-hbar-track"><span className="mc-hbar-fill" style={{ width: `${rate}%` }} /></span>
                      <strong>{fmtPct(rate)}</strong>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {ranking.length > 0 && (
            <section className="mc-card">
              <h3>Membres les plus assidus</h3>
              <ol className="mc-ranking">
                {visibleRanking.map(({ member, rate, present, recorded }, index) => (
                  <li key={member.id}>
                    <span className="mc-rank">{index + 1}</span>
                    <span className="mc-rank-name"><strong>{member.name}</strong><small>{member.pupitre}</small></span>
                    <span className="mc-rank-rate"><strong>{fmtPct(rate)}</strong><small>{present}/{recorded}</small></span>
                  </li>
                ))}
              </ol>
              {ranking.length > 5 && (
                <button type="button" className="mc-link-btn" onClick={() => setShowAll(v => !v)}>
                  {showAll ? 'Réduire' : `Voir les ${ranking.length} membres`}
                </button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
