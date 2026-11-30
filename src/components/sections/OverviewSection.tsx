import { ArrowUpRight, Compass, FlaskConical, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getChartPalette } from '../../lib/chartTheme';
import { evaluateCohortSupport, evaluatePracticalLabSupport } from '../../lib/riskDetection';
import { useTheme } from '../../lib/themeContext';
import { CohortAnalysis, LABS, SUBJECTS, SupportThresholds } from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

export type SectionId =
  | 'overview'
  | 'attendance'
  | 'performance-map'
  | 'trajectory'
  | 'lab-performance'
  | 'investigation'
  | 'math-lab'
  | 'support-radar'
  | 'insight-studio'
  | 'data-workspace';

interface OverviewSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
  onNavigate: (section: SectionId) => void;
  onSelectStudent: (studentId: string) => void;
}

export function OverviewSection({
  analysis,
  thresholds,
  onNavigate,
  onSelectStudent,
}: OverviewSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);
  const support = evaluateCohortSupport(analysis.students, thresholds);
  const labSupport = evaluatePracticalLabSupport(analysis.students, analysis.labConfig);
  const {
    overallStats,
    attendanceStats,
    subjectStats,
    trajectory,
    regression,
    correlations,
    labOverallStats,
    labStats,
  } = analysis;

  const attCorr = correlations.keyPairs[0];

  // Horizontal bar chart keeps all 7 full subject names completely readable without truncation
  const reversedSubjects = [...SUBJECTS].reverse();
  const subjectChartData: Data[] = [
    {
      type: 'bar',
      orientation: 'h',
      name: 'Theory Mean',
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => subjectStats[s.key].mean),
      marker: { color: palette.primarySeries, line: { width: 0 } },
      hovertemplate: '%{y}<br>Mean: %{x:.2f}%<extra></extra>',
    },
    {
      type: 'bar',
      orientation: 'h',
      name: 'Theory Median',
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => subjectStats[s.key].median),
      marker: { color: palette.tertiarySeries, line: { width: 0 } },
      hovertemplate: '%{y}<br>Median: %{x:.2f}%<extra></extra>',
    },
  ];

  const subjectChartLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.25,
    xaxis: {
      title: { text: 'Theory Marks (%)' },
      range: [0, 100],
    },
    yaxis: {
      showgrid: false,
      automargin: true,
    },
    margin: { t: 36, r: 16, b: 44, l: 190 },
  };

  const examLabels = ['CIE 1', 'CIE 2', 'SEE'];
  const trajectoryChartData: Data[] = [
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Class Theory Overall',
      x: examLabels,
      y: [trajectory.cie1Mean, trajectory.cie2Mean, trajectory.seeMean],
      line: { color: palette.primarySeries, width: 3.5 },
      marker: { size: 9, color: palette.primarySeries },
      hovertemplate: '%{x}<br>Class Mean: %{y:.2f}%<extra></extra>',
    },
    ...SUBJECTS.map((subj, idx) => ({
      type: 'scatter' as const,
      mode: 'lines+markers' as const,
      name: subj.shortLabel,
      x: examLabels,
      y: trajectory.subjectMeansByExam[subj.key],
      line: { color: palette.series7[idx], width: 1.6, dash: idx % 2 === 0 ? 'dot' : 'dash' } as const,
      marker: { size: 5.5, color: palette.series7[idx] },
      hovertemplate: `${subj.label} %{x}: %{y:.2f}%<extra></extra>`,
    })),
  ];

  const allTrajVals = [
    trajectory.cie1Mean,
    trajectory.cie2Mean,
    trajectory.seeMean,
    ...SUBJECTS.flatMap((s) => trajectory.subjectMeansByExam[s.key]),
  ];
  const minTraj = Math.min(...allTrajVals);
  const maxTraj = Math.max(...allTrajVals);

  const trajectoryChartLayout: Partial<Layout> = {
    yaxis: {
      title: { text: 'Mean Marks (%)' },
      range: [Math.max(0, Math.floor(minTraj - 8)), Math.min(100, Math.ceil(maxTraj + 8))],
    },
    margin: { t: 54, r: 16, b: 44, l: 50 },
  };

  const notableImprovers = [...analysis.students]
    .sort((a, b) => b.cie1_to_see_delta - a.cie1_to_see_delta)
    .slice(0, 4);

  const notableSupport = support.flagged.slice(0, 4);

  return (
    <div className="space-y-7">
      {/* Compact Balanced Cohort Summary Strip */}
      <section
        aria-label="Cohort key metrics"
        className="surface-card rounded-xl px-6 py-4 grid grid-cols-2 lg:grid-cols-5 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]"
      >
        <div className="pt-2 lg:pt-0">
          <div className="text-xs text-[var(--text-muted)]">Cohort Size</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {analysis.studentCount} students
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Theory Mean / Median</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {overallStats.mean.toFixed(1)}%{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">
              / {overallStats.median.toFixed(1)}%
            </span>
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Practical Lab Mean</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--accent-text)]">
            {labOverallStats.mean.toFixed(1)}%{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              (3 labs)
            </span>
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Flagged for Review</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--coral-text)]">
            {support.flagged.length}{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">
              ({support.higherPriorityCount} priority)
            </span>
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:pl-6 col-span-2 lg:col-span-1">
          <div className="text-xs text-[var(--text-muted)]">Attendance Correlation</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--accent-text)]">
            r = {attCorr.r.toFixed(3)}
          </div>
        </div>
      </section>

      {/* Editorial Analytical Brief + Support & Lab Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 editorial-card rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-editorial-muted)]">
              <span>Theory Cohort Brief · 7 Subjects (CIE 1 → CIE 2 → SEE)</span>
              <span className="font-mono tabular-nums">
                Range {overallStats.min.toFixed(1)}% – {overallStats.max.toFixed(1)}% · σ{' '}
                {overallStats.populationStdDev.toFixed(1)}
              </span>
            </div>

            <h2 className="mt-4 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold tracking-tight leading-snug text-balance">
              Theory performance averages{' '}
              <span className="tabular-nums underline decoration-current/30 underline-offset-4">
                {overallStats.mean.toFixed(1)}%
              </span>{' '}
              across CIE 1, CIE 2 &amp; SEE alongside {attendanceStats.mean.toFixed(1)}% attendance.
            </h2>

            <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-editorial-muted)] leading-relaxed max-w-2xl">
              Attendance shows a {attCorr.strength} {attCorr.direction} linear association with
              theory marks (r ={' '}
              <span className="font-mono tabular-nums">{attCorr.r.toFixed(3)}</span>, R² ={' '}
              <span className="font-mono tabular-nums">{regression.rSquared.toFixed(3)}</span>).
              From CIE 1 to CIE 2, class mean shifted{' '}
              <span className="font-mono tabular-nums">
                {trajectory.deltaCie1Cie2 >= 0 ? '+' : ''}
                {trajectory.deltaCie1Cie2.toFixed(1)}
              </span>{' '}
              pts, and from CIE 2 to SEE shifted{' '}
              <span className="font-mono tabular-nums">
                {trajectory.deltaCie2See >= 0 ? '+' : ''}
                {trajectory.deltaCie2See.toFixed(1)}
              </span>{' '}
              pts.
            </p>
          </div>

          <div className="mt-7 pt-5 border-t border-current/15 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4">
            {SUBJECTS.map((subj) => {
              const st = subjectStats[subj.key];
              return (
                <div key={subj.key} className="space-y-0.5">
                  <div
                    className="text-xs font-medium text-[var(--text-editorial-muted)] truncate"
                    title={subj.label}
                  >
                    {subj.shortLabel}
                  </div>
                  <div className="font-mono tabular-nums text-lg font-semibold">
                    {st.mean.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-[var(--text-editorial-muted)] font-mono tabular-nums">
                    Med {st.median.toFixed(1)} · σ {st.populationStdDev.toFixed(1)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 surface-card rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Progression, Labs &amp; Support</span>
              <span className="font-mono tabular-nums">
                &lt;{thresholds.marksThreshold}% theory · &lt;{thresholds.attendanceThreshold}% att
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-6 pb-5 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-xs text-[var(--text-muted)]">CIE 1 → SEE Shift</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className={`font-mono tabular-nums text-3xl font-semibold ${
                      trajectory.deltaCie1See >= 0
                        ? 'text-[var(--accent-text)]'
                        : 'text-[var(--coral-text)]'
                    }`}
                  >
                    {trajectory.deltaCie1See >= 0 ? '+' : ''}
                    {trajectory.deltaCie1See.toFixed(1)}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">pts</span>
                </div>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">
                  {trajectory.cohortCounts.improving} improving · {trajectory.cohortCounts.declining}{' '}
                  declining
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--text-muted)]">Separate Lab Category</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-[var(--text-primary)]">
                    {labOverallStats.mean.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">
                  {labSupport.length} need practical support (&lt;{analysis.labConfig.supportThresholdPct}
                  %)
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 text-sm">
              {LABS.map((lab) => (
                <div key={lab.key} className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>{lab.label} Mean</span>
                  <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                    {labStats[lab.key].mean.toFixed(1)}% (Med {labStats[lab.key].median.toFixed(1)}%)
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>OLS Slope (Theory / Att)</span>
                <span className="font-mono tabular-nums text-[var(--accent-text)] font-medium">
                  {regression.slope >= 0 ? '+' : ''}
                  {regression.slope.toFixed(3)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('lab-performance')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-fill-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Lab Performance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('performance-map')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium hover:border-[var(--accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              Constellation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('support-radar')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium hover:border-[var(--coral-text)] hover:text-[var(--coral-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Support Radar
            </button>
          </div>
        </section>
      </div>

      {/* Dual Analytical Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                7-Subject Theory Central Tendency
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Cohort mean versus median across CIE 1, CIE 2, and SEE (theory only)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('math-lab')}
              className="text-xs font-medium text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect Formulas <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <PlotlyChart data={subjectChartData} layout={subjectChartLayout} className="w-full h-[350px]" />
        </div>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                Examination Progression (CIE 1 → CIE 2 → SEE)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Class and subject averages across the strict three-examination sequence
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('trajectory')}
              className="text-xs font-medium text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Trajectory <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <PlotlyChart
            data={trajectoryChartData}
            layout={trajectoryChartLayout}
            className="w-full h-[350px]"
          />
        </div>
      </div>

      {/* Cohort Signals Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
              Strongest Upward Progression (CIE 1 → SEE)
            </h3>
            <span className="text-xs text-[var(--text-muted)]">Select to inspect</span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {notableImprovers.map((st) => (
              <button
                key={st.student_id}
                type="button"
                onClick={() => {
                  onSelectStudent(st.student_id);
                  onNavigate('investigation');
                }}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-[var(--bg-hover)] px-2.5 -mx-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">{st.name}</div>
                  <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                    {st.student_id} · Theory {st.overall_avg.toFixed(1)}% · Labs{' '}
                    {st.lab_avg_pct.toFixed(1)}%
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-sm font-semibold text-[var(--accent-text)]">
                    {st.cie1_to_see_delta >= 0 ? '+' : ''}
                    {st.cie1_to_see_delta.toFixed(1)} pts
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {st.cie1_avg.toFixed(0)} → {st.cie2_avg.toFixed(0)} → {st.see_avg.toFixed(0)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[var(--coral-text)]" />
              Priority Theory Support Candidates
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('support-radar')}
              className="text-xs font-medium text-[var(--coral-text)] hover:underline cursor-pointer"
            >
              View all ({support.flagged.length})
            </button>
          </div>
          {notableSupport.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6">
              No students fall below current theory marks ({thresholds.marksThreshold}%) or
              attendance ({thresholds.attendanceThreshold}%) thresholds.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {notableSupport.map((item) => (
                <button
                  key={item.student.student_id}
                  type="button"
                  onClick={() => {
                    onSelectStudent(item.student.student_id);
                    onNavigate('investigation');
                  }}
                  className="w-full py-3 flex items-center justify-between text-left hover:bg-[var(--bg-hover)] px-2.5 -mx-2.5 rounded-lg transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {item.student.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      {item.student.student_id} · {item.priority}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-semibold text-[var(--coral-text)]">
                      {item.student.overall_avg.toFixed(1)}%
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Att {item.student.attendance.toFixed(1)}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
