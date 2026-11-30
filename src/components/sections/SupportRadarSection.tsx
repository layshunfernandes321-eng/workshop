import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_SUPPORT_THRESHOLDS,
  evaluateCohortSupport,
} from '../../lib/riskDetection';
import {
  CohortAnalysis,
  SUBJECTS,
  SupportThresholds,
} from '../../lib/types';

interface SupportRadarSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
  onChangeThresholds: (next: SupportThresholds) => void;
  onInspectStudent: (studentId: string) => void;
}

type SupportCategoryFilter =
  | 'ALL'
  | 'BOTH'
  | 'LOW_MARKS'
  | 'LOW_ATTENDANCE'
  | 'DECLINING'
  | 'LAB_SUPPORT';

export function SupportRadarSection({
  analysis,
  thresholds,
  onChangeThresholds,
  onInspectStudent,
}: SupportRadarSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<SupportCategoryFilter>('ALL');

  const support = useMemo(
    () => evaluateCohortSupport(analysis.students, thresholds, analysis.labConfig),
    [analysis.students, thresholds, analysis.labConfig],
  );

  const visibleFlagged = useMemo(() => {
    switch (categoryFilter) {
      case 'BOTH':
        return support.flagged.filter((item) => item.academicConcern && item.attendanceConcern);
      case 'LOW_MARKS':
        return support.flagged.filter((item) => item.academicConcern);
      case 'LOW_ATTENDANCE':
        return support.flagged.filter((item) => item.attendanceConcern);
      case 'DECLINING':
        return support.flagged.filter((item) => item.decliningConcern);
      case 'LAB_SUPPORT':
        return support.flagged.filter((item) => item.labSupportNeeded);
      default:
        return support.flagged;
    }
  }, [support.flagged, categoryFilter]);

  const declineThreshold = thresholds.declineThreshold ?? 3;

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
              Support Radar — Configurable Academic &amp; Practical Indicators
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)] max-w-3xl">
              Transparent, non-diagnostic thresholds identifying low theory averages, low attendance,
              both combined, declining CIE 1 → SEE performance, and practical lab support needs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeThresholds(DEFAULT_SUPPORT_THRESHOLDS)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults (40% / 75% / -3 pts)
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="marks-threshold-slider" className="text-[var(--text-secondary)]">
                Low Theory Marks (&lt;%)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[var(--accent-text)]">
                {thresholds.marksThreshold}%
              </span>
            </div>
            <input
              id="marks-threshold-slider"
              type="range"
              min={20}
              max={75}
              step={1}
              value={thresholds.marksThreshold}
              onChange={(e) =>
                onChangeThresholds({
                  ...thresholds,
                  marksThreshold: Number(e.target.value),
                })
              }
              className="pulseline-range w-full"
            />
            <div className="flex justify-between text-xs text-[var(--text-muted)] font-mono">
              <span>20%</span>
              <span>Default: 40%</span>
              <span>75%</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label
                htmlFor="attendance-threshold-slider"
                className="text-[var(--text-secondary)]"
              >
                Low Attendance (&lt;%)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[var(--coral-text)]">
                {thresholds.attendanceThreshold}%
              </span>
            </div>
            <input
              id="attendance-threshold-slider"
              type="range"
              min={50}
              max={95}
              step={1}
              value={thresholds.attendanceThreshold}
              onChange={(e) =>
                onChangeThresholds({
                  ...thresholds,
                  attendanceThreshold: Number(e.target.value),
                })
              }
              className="pulseline-range w-full"
            />
            <div className="flex justify-between text-xs text-[var(--text-muted)] font-mono">
              <span>50%</span>
              <span>Default: 75%</span>
              <span>95%</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="decline-threshold-slider" className="text-[var(--text-secondary)]">
                Declining CIE 1 → SEE (≤ -pts)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[var(--coral-text)]">
                -{declineThreshold} pts
              </span>
            </div>
            <input
              id="decline-threshold-slider"
              type="range"
              min={1}
              max={15}
              step={1}
              value={declineThreshold}
              onChange={(e) =>
                onChangeThresholds({
                  ...thresholds,
                  declineThreshold: Number(e.target.value),
                })
              }
              className="pulseline-range w-full"
            />
            <div className="flex justify-between text-xs text-[var(--text-muted)] font-mono">
              <span>-1 pt</span>
              <span>Default: -3 pts</span>
              <span>-15 pts</span>
            </div>
          </div>
        </div>
      </div>

      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div>
              <span className="font-mono tabular-nums text-2xl font-semibold text-[var(--coral-text)]">
                {support.flagged.length}
              </span>{' '}
              <span className="text-xs text-[var(--text-muted)]">
                students surfaced across all 5 support indicators
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
              Both (Marks + Att): {support.higherPriorityCount} · Low marks:{' '}
              {support.academicOnlyCount + support.higherPriorityCount} · Low att:{' '}
              {support.attendanceOnlyCount + support.higherPriorityCount} · Declining:{' '}
              {support.decliningCount} · Practical labs: {support.labSupportCount}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All Flagged' },
                { id: 'BOTH', label: 'Both Marks & Att' },
                { id: 'LOW_MARKS', label: 'Low Marks' },
                { id: 'LOW_ATTENDANCE', label: 'Low Attendance' },
                { id: 'DECLINING', label: 'Declining Trend' },
                { id: 'LAB_SUPPORT', label: 'Practical Labs' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCategoryFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === f.id
                    ? 'bg-[var(--coral-fill)] text-[#111316] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleFlagged.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-[var(--border-strong)] rounded-lg">
            <p className="text-sm text-[var(--text-secondary)]">
              No students match the selected support category under the active thresholds.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {visibleFlagged.map((item) => (
              <article
                key={item.student.student_id}
                className="py-5 first:pt-2 last:pb-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
              >
                <div className="lg:col-span-5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-[var(--text-muted)]">{item.student.student_id}</span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      ·
                    </span>
                    <span
                      className={
                        item.priority === 'Higher priority for review'
                          ? 'text-[var(--coral-text)] font-semibold'
                          : 'text-[var(--text-primary)] font-medium'
                      }
                    >
                      {item.priority}
                    </span>
                  </div>
                  <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                    {item.student.name}
                  </h3>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                    Theory {item.student.overall_avg.toFixed(1)}% · Labs{' '}
                    {item.student.lab_avg_pct.toFixed(1)}% · Att{' '}
                    {item.student.attendance.toFixed(1)}% · CIE 1→SEE{' '}
                    {item.student.cie1_to_see_delta >= 0 ? '+' : ''}
                    {item.student.cie1_to_see_delta.toFixed(1)} pts
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] leading-relaxed">
                    {SUBJECTS.map(
                      (s) => `${s.shortLabel} ${item.student.subjectAvgs[s.key].toFixed(0)}%`,
                    ).join(' · ')}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                  <div>
                    <span className="text-[var(--coral-text)] font-semibold">
                      Trigger reasons:{' '}
                    </span>
                    {item.reasons.join(' ')}
                  </div>
                  <div>
                    <span className="text-[var(--text-primary)] font-semibold">
                      Support recommendation:{' '}
                    </span>
                    {item.suggestions[0]}
                  </div>
                </div>

                <div className="lg:col-span-2 lg:text-right">
                  <button
                    type="button"
                    onClick={() => onInspectStudent(item.student.student_id)}
                    className="px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-text)] hover:text-[var(--accent-text)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Investigate Student
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
