import { useMemo, useState } from 'react';
import { ArrowUpRight, FlaskConical, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getLabLabel, getSubjectShortLabel } from '../../lib/analysis';
import { getChartPalette } from '../../lib/chartTheme';
import { evaluatePracticalLabSupport } from '../../lib/riskDetection';
import { useTheme } from '../../lib/themeContext';
import {
  CohortAnalysis,
  DEFAULT_LAB_CONFIG,
  LABS,
  LabAssessmentConfig,
  LabKey,
  StudentComputed,
} from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface LabPerformanceSectionProps {
  analysis: CohortAnalysis;
  labConfig: LabAssessmentConfig;
  selectedStudentId: string;
  onChangeLabConfig: (next: LabAssessmentConfig) => void;
  onSelectStudent: (studentId: string) => void;
  onInspectStudent: (studentId: string) => void;
}

type LabFilter = 'ALL' | 'SUPPORT' | 'ON_TRACK';
type DistView = 'boxplot' | 'overall_hist' | LabKey;

export function LabPerformanceSection({
  analysis,
  labConfig,
  selectedStudentId,
  onChangeLabConfig,
  onSelectStudent,
  onInspectStudent,
}: LabPerformanceSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);

  const [showConfig, setShowConfig] = useState(false);
  const [labFilter, setLabFilter] = useState<LabFilter>('ALL');
  const [focusLab, setFocusLab] = useState<'ALL' | LabKey>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [distView, setDistView] = useState<DistView>('boxplot');

  const practicalSupport = useMemo(
    () => evaluatePracticalLabSupport(analysis.students, labConfig),
    [analysis.students, labConfig],
  );

  const singleLabMax = labConfig.continuousMax + labConfig.examMax;

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analysis.students
      .filter((st) => {
        if (labFilter === 'SUPPORT' && !st.needs_lab_support) return false;
        if (labFilter === 'ON_TRACK' && st.needs_lab_support) return false;
        if (
          focusLab !== 'ALL' &&
          labFilter === 'SUPPORT' &&
          st.labScores[focusLab].pct >= labConfig.supportThresholdPct &&
          st.labAttendance[focusLab].pct >= labConfig.labAttendanceThresholdPct
        ) {
          return false;
        }
        if (q && !st.name.toLowerCase().includes(q) && !st.student_id.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (focusLab !== 'ALL') {
          return b.labScores[focusLab].pct - a.labScores[focusLab].pct;
        }
        return b.lab_avg_pct - a.lab_avg_pct;
      });
  }, [
    analysis.students,
    labFilter,
    focusLab,
    searchQuery,
    labConfig.supportThresholdPct,
    labConfig.labAttendanceThresholdPct,
  ]);

  const activeStudent: StudentComputed | undefined =
    analysis.students.find((s) => s.student_id === selectedStudentId) ??
    filteredStudents[0] ??
    analysis.students[0];

  // Chart 1: Lab-wise comparison (Python Lab, DSA Lab, DSD Lab) - Mean, Median, Component %s
  const labOverviewData: Data[] = [
    {
      type: 'bar',
      name: 'Lab Mean (%)',
      x: LABS.map((l) => l.label),
      y: LABS.map((l) => analysis.labStats[l.key].mean),
      marker: { color: palette.primarySeries },
      hovertemplate: '%{x}<br>Overall Lab Mean: %{y:.1f}%<extra></extra>',
    },
    {
      type: 'bar',
      name: 'Lab Median (%)',
      x: LABS.map((l) => l.label),
      y: LABS.map((l) => analysis.labStats[l.key].median),
      marker: { color: palette.tertiarySeries },
      hovertemplate: '%{x}<br>Median: %{y:.1f}%<extra></extra>',
    },
    {
      type: 'bar',
      name: `${labConfig.continuousLabel} (%)`,
      x: LABS.map((l) => l.label),
      y: LABS.map(
        (l) => (analysis.labComponentStats[l.key].continuous.mean / labConfig.continuousMax) * 100,
      ),
      marker: { color: palette.secondarySeries },
      hovertemplate: `%{x}<br>${labConfig.continuousLabel}: %{y:.1f}%<extra></extra>`,
    },
    {
      type: 'bar',
      name: `${labConfig.examLabel} (%)`,
      x: LABS.map((l) => l.label),
      y: LABS.map(
        (l) => (analysis.labComponentStats[l.key].exam.mean / labConfig.examMax) * 100,
      ),
      marker: { color: palette.warningSeries },
      hovertemplate: `%{x}<br>${labConfig.examLabel}: %{y:.1f}%<extra></extra>`,
    },
  ];

  const labOverviewLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.22,
    yaxis: { title: { text: 'Score (%)' }, range: [0, 105] },
    margin: { t: 48, r: 16, b: 44, l: 50 },
  };

  // Chart 2: Distribution across the 3 labs (Box plot or Histogram)
  const distData: Data[] = useMemo(() => {
    if (distView === 'boxplot') {
      return LABS.map((lab, idx) => ({
        type: 'box',
        name: lab.label,
        y: analysis.students.map((s) => s.labScores[lab.key].pct),
        boxpoints: 'all',
        jitter: 0.35,
        pointpos: -1.6,
        marker: { color: palette.series7[idx], size: 5.5, opacity: 0.75 },
        line: { color: palette.series7[idx], width: 2 },
        hovertemplate: `${lab.label}: %{y:.1f}%<extra></extra>`,
      }));
    }

    const values =
      distView === 'overall_hist'
        ? analysis.students.map((s) => s.lab_avg_pct)
        : analysis.students.map((s) => s.labScores[distView].pct);

    return [
      {
        type: 'histogram',
        x: values,
        nbinsx: 10,
        name: distView === 'overall_hist' ? 'Overall Lab Avg' : getLabLabel(distView),
        marker: {
          color: palette.primarySeries,
          line: { color: palette.markerOutline, width: 1 },
        },
      },
    ];
  }, [distView, analysis.students, palette]);

  const distLayout: Partial<Layout> =
    distView === 'boxplot'
      ? {
          yaxis: { title: { text: 'Lab Score (%)' }, range: [0, 105] },
          shapes: [
            {
              type: 'line',
              x0: -0.5,
              x1: 2.5,
              y0: labConfig.supportThresholdPct,
              y1: labConfig.supportThresholdPct,
              line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
            },
          ],
          margin: { t: 44, r: 16, b: 44, l: 50 },
        }
      : {
          xaxis: { title: { text: 'Lab Percentage (%)' }, range: [0, 102] },
          yaxis: { title: { text: 'Student Count' } },
          margin: { t: 40, r: 16, b: 48, l: 48 },
        };

  // Chart 3: Selected Student Lab vs Cohort Mean & Paired Theory Subject (distinct bars)
  const studentLabChartData: Data[] = activeStudent
    ? [
        {
          type: 'bar',
          name: `${activeStudent.name} (Lab %)`,
          x: LABS.map((l) => l.label),
          y: LABS.map((l) => activeStudent.labScores[l.key].pct),
          marker: { color: palette.primarySeries },
          hovertemplate: '%{x}<br>Student Lab: %{y:.1f}%<extra></extra>',
        },
        {
          type: 'bar',
          name: 'Cohort Lab Mean (%)',
          x: LABS.map((l) => l.label),
          y: LABS.map((l) => analysis.labStats[l.key].mean),
          marker: { color: palette.tertiarySeries },
          hovertemplate: '%{x}<br>Cohort Lab Mean: %{y:.1f}%<extra></extra>',
        },
        {
          type: 'bar',
          name: 'Paired Theory Subject (%)',
          x: LABS.map((l) => `${l.label} / ${getSubjectShortLabel(l.pairedSubject)}`),
          y: LABS.map((l) => activeStudent.subjectAvgs[l.pairedSubject]),
          marker: { color: palette.secondarySeries },
          hovertemplate: '%{x}<br>Theory Avg: %{y:.1f}%<extra></extra>',
        },
      ]
    : [];

  const studentLabChartLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.25,
    yaxis: { title: { text: 'Percentage (%)' }, range: [0, 105] },
    margin: { t: 48, r: 16, b: 56, l: 48 },
  };

  return (
    <div className="space-y-6">
      {/* Header + Configurable Practical Marking Pattern Toggle */}
      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-text)]">
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Separate Practical Category · Independent from CIE 1 / CIE 2 / SEE</span>
            </div>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
              Lab Performance — Python Lab, DSA Lab & DSD Lab
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Active pattern:{' '}
              <span className="font-mono text-[var(--text-primary)]">
                {labConfig.continuousLabel} (0–{labConfig.continuousMax}) + {labConfig.examLabel} (0–
                {labConfig.examMax}) = {singleLabMax} max/lab
              </span>{' '}
              · Marks threshold &lt;{labConfig.supportThresholdPct}% · Lab Att &lt;
              {labConfig.labAttendanceThresholdPct}% ·{' '}
              {labConfig.combineWithTheory
                ? `Explicit combined theory/lab weight active (${labConfig.theoryWeightPct}/${100 - labConfig.theoryWeightPct})`
                : 'Kept strictly separate from theory overall average'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showConfig ? 'Hide Lab Marking Pattern' : 'Configure Lab Marking Pattern'}
          </button>
        </div>

        {showConfig && (
          <div className="pt-5 border-t border-[var(--border-subtle)] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[var(--text-secondary)]">
                Adjust maximum marks to match your department&apos;s practical rubric. Imported/active
                records are validated and clamped dynamically against configured bounds.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { label: '50 + 50 (100)', c: 50, e: 50 },
                    { label: '25 + 25 (50)', c: 25, e: 25 },
                    { label: '30 + 20 (50)', c: 30, e: 20 },
                    { label: '40 + 60 (100)', c: 40, e: 60 },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onChangeLabConfig({
                        ...labConfig,
                        continuousMax: preset.c,
                        examMax: preset.e,
                      })
                    }
                    className={`px-2.5 py-1 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                      labConfig.continuousMax === preset.c && labConfig.examMax === preset.e
                        ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onChangeLabConfig(DEFAULT_LAB_CONFIG)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Component 1 Label
                </label>
                <input
                  type="text"
                  value={labConfig.continuousLabel}
                  onChange={(e) =>
                    onChangeLabConfig({ ...labConfig, continuousLabel: e.target.value })
                  }
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Component 1 Max Marks
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={labConfig.continuousMax}
                  onChange={(e) =>
                    onChangeLabConfig({
                      ...labConfig,
                      continuousMax: Math.max(1, Number(e.target.value) || 50),
                    })
                  }
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Component 2 Label
                </label>
                <input
                  type="text"
                  value={labConfig.examLabel}
                  onChange={(e) => onChangeLabConfig({ ...labConfig, examLabel: e.target.value })}
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Component 2 Max Marks
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={labConfig.examMax}
                  onChange={(e) =>
                    onChangeLabConfig({
                      ...labConfig,
                      examMax: Math.max(1, Number(e.target.value) || 50),
                    })
                  }
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Practical Support Threshold (%)
                  </span>
                  <span className="font-mono font-semibold text-[var(--coral-text)]">
                    {labConfig.supportThresholdPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={80}
                  step={5}
                  value={labConfig.supportThresholdPct}
                  onChange={(e) =>
                    onChangeLabConfig({
                      ...labConfig,
                      supportThresholdPct: Number(e.target.value),
                    })
                  }
                  className="pulseline-range w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Min Lab Attendance Threshold (%)
                  </span>
                  <span className="font-mono font-semibold text-[var(--coral-text)]">
                    {labConfig.labAttendanceThresholdPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={5}
                  value={labConfig.labAttendanceThresholdPct}
                  onChange={(e) =>
                    onChangeLabConfig({
                      ...labConfig,
                      labAttendanceThresholdPct: Number(e.target.value),
                    })
                  }
                  className="pulseline-range w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-subtle)] rounded-lg px-4 py-2.5">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={labConfig.combineWithTheory}
                    onChange={(e) =>
                      onChangeLabConfig({
                        ...labConfig,
                        combineWithTheory: e.target.checked,
                      })
                    }
                    className="accent-[#A3CF15]"
                  />
                  <span>Calculate optional combined Theory + Lab index</span>
                </label>
                {labConfig.combineWithTheory && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-[var(--text-muted)]">Theory %:</span>
                    <input
                      type="number"
                      min={50}
                      max={95}
                      step={5}
                      value={labConfig.theoryWeightPct}
                      onChange={(e) =>
                        onChangeLabConfig({
                          ...labConfig,
                          theoryWeightPct: Math.min(95, Math.max(50, Number(e.target.value) || 80)),
                        })
                      }
                      className="w-16 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-2 py-1 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact Lab KPI Strip */}
      <section className="surface-card rounded-xl px-6 py-4 grid grid-cols-2 lg:grid-cols-5 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        <div className="pt-2 lg:pt-0">
          <div className="text-xs text-[var(--text-muted)]">Overall Lab Mean / Med</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {analysis.labOverallStats.mean.toFixed(1)}%{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">
              / {analysis.labOverallStats.median.toFixed(1)}%
            </span>
          </div>
        </div>
        {LABS.map((lab) => {
          const st = analysis.labStats[lab.key];
          return (
            <div key={lab.key} className="pt-2 lg:pt-0 lg:pl-6">
              <div className="text-xs text-[var(--text-muted)]">{lab.label}</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--accent-text)]">
                {st.mean.toFixed(1)}%{' '}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  (σ {st.populationStdDev.toFixed(1)})
                </span>
              </div>
            </div>
          );
        })}
        <div className="pt-2 lg:pt-0 lg:pl-6 col-span-2 lg:col-span-1">
          <div className="text-xs text-[var(--text-muted)]">Needs Practical Support</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--coral-text)]">
            {practicalSupport.length}{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              (Marks &lt;{labConfig.supportThresholdPct}% / Att &lt;
              {labConfig.labAttendanceThresholdPct}%)
            </span>
          </div>
        </div>
      </section>

      {/* Lab Comparison & Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Lab-Wise & Component Breakdown
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-2">
            Comparison of Python Lab, DSA Lab, and DSD Lab across mean, median, and practical
            components
          </p>
          <PlotlyChart data={labOverviewData} layout={labOverviewLayout} className="w-full h-[350px]" />
        </div>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                Lab Performance Distribution
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Cohort spread across labs (dotted line marks {labConfig.supportThresholdPct}% threshold)
              </p>
            </div>
            <select
              aria-label="Select distribution view"
              value={distView}
              onChange={(e) => setDistView(e.target.value as DistView)}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="boxplot">Box Plot (All 3 Labs)</option>
              <option value="overall_hist">Overall Lab Histogram</option>
              {LABS.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label} Histogram
                </option>
              ))}
            </select>
          </div>
          <PlotlyChart data={distData} layout={distLayout} className="w-full h-[350px]" />
        </div>
      </div>

      {/* Individual Student Lab Profile + Practical Support Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 editorial-card rounded-xl p-6 space-y-5">
          {activeStudent && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-current/15">
                <div>
                  <div className="text-xs font-mono text-[var(--text-editorial-muted)]">
                    Individual Lab Profile · {activeStudent.student_id}
                  </div>
                  <h3 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold">
                    {activeStudent.name}
                  </h3>
                </div>
                <select
                  aria-label="Select student for lab profile"
                  value={activeStudent.student_id}
                  onChange={(e) => onSelectStudent(e.target.value)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {analysis.students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.student_id} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    Overall Lab Avg
                  </div>
                  <div className="text-xl font-semibold">
                    {activeStudent.lab_avg_pct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    Lab Attendance
                  </div>
                  <div className="text-xl font-semibold">
                    {activeStudent.lab_attendance_avg.toFixed(1)}%{' '}
                    <span className="text-xs font-normal text-[var(--text-editorial-muted)]">
                      ({activeStudent.lab_present_count}/{activeStudent.lab_total_sessions})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    Theory Avg (Separate)
                  </div>
                  <div className="text-xl font-semibold">
                    {activeStudent.overall_avg.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    {labConfig.combineWithTheory ? 'Configured Combined' : 'Strongest Lab'}
                  </div>
                  <div className="text-base font-sans font-semibold mt-0.5">
                    {labConfig.combineWithTheory && activeStudent.combined_academic_avg !== null
                      ? `${activeStudent.combined_academic_avg.toFixed(1)}%`
                      : getLabLabel(activeStudent.strongest_lab)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-current/15 text-xs text-[var(--text-editorial-muted)]">
                      <th className="py-2 text-left font-medium">Lab</th>
                      <th className="py-2 text-right font-medium">
                        {labConfig.continuousLabel} (/{labConfig.continuousMax})
                      </th>
                      <th className="py-2 text-right font-medium">
                        {labConfig.examLabel} (/{labConfig.examMax})
                      </th>
                      <th className="py-2 text-right font-medium">Total (/{singleLabMax})</th>
                      <th className="py-2 text-right font-medium">Lab %</th>
                      <th className="py-2 text-right font-medium">Lab Att (P/T)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-current/10 font-mono tabular-nums">
                    {LABS.map((lab) => {
                      const sc = activeStudent.labScores[lab.key];
                      const att = activeStudent.labAttendance[lab.key];
                      const isLow = sc.pct < labConfig.supportThresholdPct;
                      const isLowAtt = att.pct < labConfig.labAttendanceThresholdPct;
                      return (
                        <tr key={lab.key}>
                          <td className="py-2.5 font-sans font-medium">{lab.label}</td>
                          <td className="py-2.5 text-right">{sc.continuous.toFixed(1)}</td>
                          <td className="py-2.5 text-right">{sc.exam.toFixed(1)}</td>
                          <td className="py-2.5 text-right">{sc.total.toFixed(1)}</td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              isLow ? 'text-[var(--coral-text)]' : ''
                            }`}
                          >
                            {sc.pct.toFixed(1)}%
                          </td>
                          <td
                            className={`py-2.5 text-right ${
                              isLowAtt ? 'text-[var(--coral-text)] font-semibold' : ''
                            }`}
                          >
                            {att.pct.toFixed(0)}% ({att.present}/{att.total})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="surface-card rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--text-muted)] mb-1">
                  Lab vs. Cohort Mean & Paired Theory Subject (Separate Categories)
                </div>
                <PlotlyChart
                  data={studentLabChartData}
                  layout={studentLabChartLayout}
                  className="w-full h-[270px]"
                />
              </div>
            </>
          )}
        </div>

        {/* Students Needing Additional Practical Support + Correlations */}
        <div className="lg:col-span-5 space-y-6">
          <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                  Practical Support Candidates
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Students below {labConfig.supportThresholdPct}% marks or{' '}
                  {labConfig.labAttendanceThresholdPct}% lab attendance
                </p>
              </div>
              <span className="font-mono tabular-nums text-lg font-semibold text-[var(--coral-text)]">
                {practicalSupport.length}
              </span>
            </div>

            {practicalSupport.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-4">
                All students meet the {labConfig.supportThresholdPct}% practical marks and{' '}
                {labConfig.labAttendanceThresholdPct}% lab attendance thresholds.
              </p>
            ) : (
              <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-subtle)] pr-1">
                {practicalSupport.map((item) => (
                  <div key={item.student.student_id} className="py-3.5 first:pt-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(item.student.student_id)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {item.student.name}
                        </span>{' '}
                        <span className="text-xs font-mono text-[var(--text-muted)]">
                          ({item.student.student_id})
                        </span>
                      </button>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[var(--coral-text)]">
                        {item.student.lab_avg_pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {item.reasons.join(' ')}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {item.suggestion}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card rounded-xl p-5 sm:p-6 space-y-3">
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
              Lab-to-Lab & Lab-to-Theory Correlations
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Descriptive Pearson co-movement (does not combine scores)
            </p>
            <div className="divide-y divide-[var(--border-subtle)]">
              {analysis.labCorrelations.map((pair) => (
                <div
                  key={`${pair.varA}-${pair.varB}`}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[var(--text-secondary)]">
                    {pair.varA} × {pair.varB}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--accent-text)] shrink-0">
                    r = {pair.r.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Student-Wise Lab Comparison Ledger with Interactive Filters */}
      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
              Student-Wise Lab Comparison Matrix
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Showing {filteredStudents.length} of {analysis.studentCount} students · Select any
              row to update profile above
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or ID..."
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <select
              aria-label="Filter by lab focus"
              value={focusLab}
              onChange={(e) => setFocusLab(e.target.value as 'ALL' | LabKey)}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="ALL">Sort by Overall Lab Avg</option>
              {LABS.map((l) => (
                <option key={l.key} value={l.key}>
                  Sort by {l.label}
                </option>
              ))}
            </select>
            <div className="flex gap-1">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'SUPPORT', label: 'Support Needed' },
                  { id: 'ON_TRACK', label: 'On Track' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLabFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    labFilter === f.id
                      ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 bg-[var(--bg-surface)]">
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-3 pr-3 font-medium">ID</th>
                <th className="py-3 pr-3 font-medium">Student</th>
                <th className="py-3 px-2 font-medium text-right">Python Lab</th>
                <th className="py-3 px-2 font-medium text-right">DSA Lab</th>
                <th className="py-3 px-2 font-medium text-right">DSD Lab</th>
                <th className="py-3 px-2 font-medium text-right">Lab Avg</th>
                <th className="py-3 px-2 font-medium text-right">Lab Att</th>
                <th className="py-3 px-2 font-medium text-right">Theory Avg</th>
                <th className="py-3 pl-3 font-medium text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredStudents.map((st) => (
                <tr
                  key={st.student_id}
                  onClick={() => onSelectStudent(st.student_id)}
                  className={`cursor-pointer transition-colors ${
                    st.student_id === activeStudent?.student_id
                      ? 'bg-[var(--bg-hover)]'
                      : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    {st.student_id}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                    {st.name}
                  </td>
                  {LABS.map((lab) => {
                    const sc = st.labScores[lab.key];
                    return (
                      <td
                        key={lab.key}
                        className={`py-2.5 px-2 font-mono tabular-nums text-right ${
                          sc.pct < labConfig.supportThresholdPct
                            ? 'text-[var(--coral-text)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {sc.pct.toFixed(1)}%
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right font-semibold text-[var(--accent-text)]">
                    {st.lab_avg_pct.toFixed(1)}%
                  </td>
                  <td
                    className={`py-2.5 px-2 font-mono tabular-nums text-right ${
                      st.lab_attendance_avg < labConfig.labAttendanceThresholdPct
                        ? 'text-[var(--coral-text)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {st.lab_attendance_avg.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-muted)]">
                    {st.overall_avg.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectStudent(st.student_id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Dossier <ArrowUpRight className="w-3 h-3" />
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
