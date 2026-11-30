import { useState } from 'react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getChartPalette } from '../../lib/chartTheme';
import { useTheme } from '../../lib/themeContext';
import { CohortAnalysis, SUBJECTS, TrajectoryDirection } from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface TrajectorySectionProps {
  analysis: CohortAnalysis;
  onInspectStudent: (studentId: string) => void;
}

export function TrajectorySection({ analysis, onInspectStudent }: TrajectorySectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);
  const [directionFilter, setDirectionFilter] = useState<'ALL' | TrajectoryDirection>('ALL');
  const { trajectory, examStats } = analysis;

  const examPeriods = ['CIE 1', 'CIE 2', 'SEE'];

  const lineData: Data[] = [
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Overall Theory Mean',
      x: examPeriods,
      y: [trajectory.cie1Mean, trajectory.cie2Mean, trajectory.seeMean],
      line: { color: palette.primarySeries, width: 3.5 },
      marker: { size: 10, color: palette.primarySeries },
      hovertemplate: '%{x}<br>Overall Mean: %{y:.2f}%<extra></extra>',
    },
    ...SUBJECTS.map((subj, idx) => ({
      type: 'scatter' as const,
      mode: 'lines+markers' as const,
      name: subj.label,
      x: examPeriods,
      y: trajectory.subjectMeansByExam[subj.key],
      line: {
        color: palette.series7[idx],
        width: 2,
        dash: idx % 3 === 0 ? 'solid' : idx % 3 === 1 ? 'dash' : 'dot',
      } as const,
      marker: { size: 6.5, color: palette.series7[idx] },
      hovertemplate: `${subj.label} %{x}: %{y:.2f}%<extra></extra>`,
    })),
  ];

  const allSeriesVals = [
    trajectory.cie1Mean,
    trajectory.cie2Mean,
    trajectory.seeMean,
    ...SUBJECTS.flatMap((s) => trajectory.subjectMeansByExam[s.key]),
  ];
  const minY = Math.max(0, Math.floor(Math.min(...allSeriesVals) - 8));
  const maxY = Math.min(100, Math.ceil(Math.max(...allSeriesVals) + 8));

  const lineLayout: Partial<Layout> = {
    yaxis: {
      title: { text: 'Cohort Theory Mean (%)' },
      range: [minY, maxY],
    },
    margin: { t: 70, r: 20, b: 44, l: 52 },
  };

  const filteredStudents = analysis.students
    .filter((s) => (directionFilter === 'ALL' ? true : s.trajectory_label === directionFilter))
    .sort((a, b) => b.cie1_to_see_delta - a.cie1_to_see_delta);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 surface-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
                Examination Progression (CIE 1 → CIE 2 → SEE)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                CIE 1 → CIE 2 internal progression · CIE 2 → SEE final exam progression · descriptive
                only
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-medium text-[var(--accent-text)]">
              Overall slope: {trajectory.trendSlope >= 0 ? '+' : ''}
              {trajectory.trendSlope.toFixed(2)} pts / exam
            </span>
          </div>
          <PlotlyChart data={lineData} layout={lineLayout} className="w-full h-[380px]" />
        </div>

        <div className="lg:col-span-4 editorial-card rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-[var(--text-editorial-muted)]">
              Three-Stage Progression Summary
            </div>
            <div className="mt-4 space-y-4 divide-y divide-current/15">
              {[
                {
                  title: 'CIE 1',
                  sub: 'Initial Internal Exam',
                  stats: examStats.cie1,
                  deltaLabel: null as string | null,
                },
                {
                  title: 'CIE 2',
                  sub: 'Internal Progression (CIE 1 → CIE 2)',
                  stats: examStats.cie2,
                  deltaLabel: `${trajectory.deltaCie1Cie2 >= 0 ? '+' : ''}${trajectory.deltaCie1Cie2.toFixed(1)} pts vs CIE 1`,
                },
                {
                  title: 'SEE (Semester End Exam)',
                  sub: 'Final Exam Progression (CIE 2 → SEE)',
                  stats: examStats.see,
                  deltaLabel: `${trajectory.deltaCie2See >= 0 ? '+' : ''}${trajectory.deltaCie2See.toFixed(1)} pts vs CIE 2`,
                },
              ].map((period) => (
                <div
                  key={period.title}
                  className="pt-3 first:pt-0 flex items-baseline justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold">{period.title}</div>
                    <div className="text-[11px] text-[var(--text-editorial-muted)]">
                      {period.sub}
                    </div>
                    <div className="text-xs text-[var(--text-editorial-muted)] font-mono tabular-nums">
                      Med {period.stats.median.toFixed(1)}% · σ{' '}
                      {period.stats.populationStdDev.toFixed(1)}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-xl font-semibold">{period.stats.mean.toFixed(1)}%</div>
                    {period.deltaLabel && (
                      <div className="text-xs text-[var(--text-editorial-muted)]">
                        {period.deltaLabel}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-current/15 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span>CIE 1 → SEE Net Progression</span>
              <span className="font-semibold">
                {trajectory.deltaCie1See >= 0 ? '+' : ''}
                {trajectory.deltaCie1See.toFixed(1)} pts ({trajectory.direction})
              </span>
            </div>
            <p className="text-xs text-[var(--text-editorial-muted)] leading-relaxed">
              {trajectory.interpretation}
            </p>
          </div>
        </div>
      </div>

      {/* Grouped CIE 1 vs CIE 2 vs SEE Subject Comparison + Progression Deltas */}
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-1">
          CIE 1 vs. CIE 2 vs. SEE by Subject
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-2">
          Cohort mean comparison across the three theory examinations for all seven subjects
        </p>
        <PlotlyChart
          data={[
            {
              type: 'bar',
              name: 'CIE 1',
              x: SUBJECTS.map((s) => s.shortLabel),
              y: SUBJECTS.map((s) => trajectory.subjectMeansByExam[s.key][0]),
              marker: { color: palette.tertiarySeries },
              hovertemplate: '%{x} CIE 1: %{y:.1f}%<extra></extra>',
            },
            {
              type: 'bar',
              name: 'CIE 2',
              x: SUBJECTS.map((s) => s.shortLabel),
              y: SUBJECTS.map((s) => trajectory.subjectMeansByExam[s.key][1]),
              marker: { color: palette.secondarySeries },
              hovertemplate: '%{x} CIE 2: %{y:.1f}%<extra></extra>',
            },
            {
              type: 'bar',
              name: 'SEE',
              x: SUBJECTS.map((s) => s.shortLabel),
              y: SUBJECTS.map((s) => trajectory.subjectMeansByExam[s.key][2]),
              marker: { color: palette.primarySeries },
              hovertemplate: '%{x} SEE: %{y:.1f}%<extra></extra>',
            },
          ]}
          layout={{
            barmode: 'group',
            bargap: 0.25,
            yaxis: { title: { text: 'Mean Marks (%)' }, range: [0, 100] },
            margin: { t: 40, r: 16, b: 48, l: 48 },
          }}
          className="w-full h-[320px]"
        />
      </div>

      {/* Subject-wise Progression Deltas */}
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-3">
          Subject-Wise Progression Across CIE 1 → CIE 2 → SEE
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-2.5 pr-4 font-medium">Theory Subject</th>
                <th className="py-2.5 px-3 font-medium text-right">CIE 1 Mean</th>
                <th className="py-2.5 px-3 font-medium text-right">CIE 2 Mean</th>
                <th className="py-2.5 px-3 font-medium text-right">SEE Mean</th>
                <th className="py-2.5 px-3 font-medium text-right">CIE 1 → CIE 2</th>
                <th className="py-2.5 px-3 font-medium text-right">CIE 2 → SEE</th>
                <th className="py-2.5 pl-3 font-medium text-right">CIE 1 → SEE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
              {SUBJECTS.map((subj) => {
                const [m1, m2, mSee] = trajectory.subjectMeansByExam[subj.key];
                const d = trajectory.subjectProgressionDeltas[subj.key];
                return (
                  <tr key={subj.key} className="hover:bg-[var(--bg-hover)]">
                    <td className="py-2.5 pr-4 font-sans font-medium text-[var(--text-primary)]">
                      {subj.label}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                      {m1.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                      {m2.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                      {mSee.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                      {d.cie1ToCie2 >= 0 ? '+' : ''}
                      {d.cie1ToCie2.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-secondary)]">
                      {d.cie2ToSee >= 0 ? '+' : ''}
                      {d.cie2ToSee.toFixed(1)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-semibold ${
                        d.cie1ToSee >= 1.5
                          ? 'text-[var(--accent-text)]'
                          : d.cie1ToSee <= -1.5
                            ? 'text-[var(--coral-text)]'
                            : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {d.cie1ToSee >= 0 ? '+' : ''}
                      {d.cie1ToSee.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Student Trajectory Table */}
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
              Individual Student Examination Progression
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Overall Improving (≥ +3.0 pts): {trajectory.cohortCounts.improving} · Steady:{' '}
              {trajectory.cohortCounts.steady} · Declining (≤ -3.0 pts):{' '}
              {trajectory.cohortCounts.declining}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'Improving', 'Steady', 'Declining'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirectionFilter(dir)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  directionFilter === dir
                    ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {dir === 'ALL' ? 'All Students' : dir}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-3 pr-4 font-medium">ID</th>
                <th className="py-3 pr-4 font-medium">Student Name</th>
                <th className="py-3 px-2 font-medium text-right">CIE 1</th>
                <th className="py-3 px-2 font-medium text-right">CIE 2</th>
                <th className="py-3 px-2 font-medium text-right">SEE</th>
                <th className="py-3 px-2 font-medium text-right">CIE 1→2</th>
                <th className="py-3 px-2 font-medium text-right">CIE 2→SEE</th>
                <th className="py-3 px-2 font-medium text-right">CIE 1→SEE</th>
                <th className="py-3 px-2 font-medium">Status</th>
                <th className="py-3 pl-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredStudents.map((st) => (
                <tr key={st.student_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                  <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    {st.student_id}
                  </td>
                  <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">{st.name}</td>
                  <td className="py-3 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                    {st.cie1_avg.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                    {st.cie2_avg.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                    {st.see_avg.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                    {st.cie1_to_cie2_delta >= 0 ? '+' : ''}
                    {st.cie1_to_cie2_delta.toFixed(1)}
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                    {st.cie2_to_see_delta >= 0 ? '+' : ''}
                    {st.cie2_to_see_delta.toFixed(1)}
                  </td>
                  <td
                    className={`py-3 px-2 font-mono tabular-nums text-right font-semibold ${
                      st.cie1_to_see_delta >= 3
                        ? 'text-[var(--accent-text)]'
                        : st.cie1_to_see_delta <= -3
                          ? 'text-[var(--coral-text)]'
                          : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {st.cie1_to_see_delta >= 0 ? '+' : ''}
                    {st.cie1_to_see_delta.toFixed(1)}
                  </td>
                  <td className="py-3 px-2 text-xs text-[var(--text-secondary)]">
                    {st.trajectory_label}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectStudent(st.student_id)}
                      className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Investigate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
