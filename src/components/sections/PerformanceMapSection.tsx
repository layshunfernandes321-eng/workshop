import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Data, Layout, PlotMouseEvent } from 'plotly.js-dist-min';
import { getLabLabel, getSubjectLabel } from '../../lib/analysis';
import { getChartPalette } from '../../lib/chartTheme';
import { useTheme } from '../../lib/themeContext';
import {
  CohortAnalysis,
  LABS,
  LabKey,
  PerformanceBand,
  StudentComputed,
  SUBJECTS,
  SubjectKey,
  SupportThresholds,
} from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface PerformanceMapSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
  selectedStudentId: string;
  onSelectStudent: (studentId: string) => void;
  onInspectStudent: (studentId: string) => void;
}

type YMetric = 'overall_avg' | 'lab_avg_pct' | SubjectKey | LabKey;

export function PerformanceMapSection({
  analysis,
  thresholds,
  selectedStudentId,
  onSelectStudent,
  onInspectStudent,
}: PerformanceMapSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);

  const [bandFilter, setBandFilter] = useState<'ALL' | PerformanceBand>('ALL');
  const [yMetric, setYMetric] = useState<YMetric>('overall_avg');
  const [minAttendance, setMinAttendance] = useState<number>(0);
  const [showRegression, setShowRegression] = useState<boolean>(true);
  const [showThresholds, setShowThresholds] = useState<boolean>(true);

  const bandColors: Record<PerformanceBand, string> = useMemo(
    () => ({
      'Strong performance': palette.primarySeries,
      'Developing performance': palette.secondarySeries,
      'Academic support review': palette.warningSeries,
    }),
    [palette],
  );

  const isLabMetric = (m: YMetric): m is 'lab_avg_pct' | LabKey =>
    m === 'lab_avg_pct' || LABS.some((l) => l.key === m);

  const getYValue = (s: StudentComputed, m: YMetric = yMetric): number => {
    if (m === 'overall_avg') return s.overall_avg;
    if (m === 'lab_avg_pct') return s.lab_avg_pct;
    if (LABS.some((l) => l.key === m)) return s.labScores[m as LabKey].pct;
    return s.subjectAvgs[m as SubjectKey];
  };

  const yAxisTitle = useMemo(() => {
    if (yMetric === 'overall_avg') return 'Overall Theory Average (7 Subjects, %)';
    if (yMetric === 'lab_avg_pct') return 'Practical Lab Overall Average (%)';
    if (LABS.some((l) => l.key === yMetric)) return `${getLabLabel(yMetric as LabKey)} (%)`;
    return `${getSubjectLabel(yMetric as SubjectKey)} (%)`;
  }, [yMetric]);

  const filteredStudents = useMemo(() => {
    return analysis.students.filter((st) => {
      if (bandFilter !== 'ALL' && st.performance_band !== bandFilter) return false;
      if (st.attendance < minAttendance) return false;
      return true;
    });
  }, [analysis.students, bandFilter, minAttendance]);

  const activeStudent: StudentComputed | undefined =
    analysis.students.find((s) => s.student_id === selectedStudentId) ?? filteredStudents[0];

  const chartData: Data[] = useMemo(() => {
    const bands: PerformanceBand[] = [
      'Strong performance',
      'Developing performance',
      'Academic support review',
    ];

    const traces: Data[] = bands
      .map((band) => {
        const group = filteredStudents.filter((s) => s.performance_band === band);
        if (group.length === 0) return null;

        return {
          type: 'scatter',
          mode: 'markers',
          name: `${band} (${group.length})`,
          x: group.map((s) => s.attendance),
          y: group.map((s) => getYValue(s, yMetric)),
          customdata: group.map((s) => [
            s.student_id,
            s.name,
            s.overall_avg.toFixed(1),
            s.lab_avg_pct.toFixed(1),
            s.subjectAvgs.dsd.toFixed(1),
            s.subjectAvgs.dsa.toFixed(1),
            s.subjectAvgs.computer_organisation.toFixed(1),
            s.subjectAvgs.mathematics.toFixed(1),
            s.subjectAvgs.python.toFixed(1),
            s.subjectAvgs.software_engineering.toFixed(1),
            s.subjectAvgs.uhv.toFixed(1),
            s.cie1_to_see_delta >= 0
              ? `+${s.cie1_to_see_delta.toFixed(1)}`
              : s.cie1_to_see_delta.toFixed(1),
          ]),
          marker: {
            color: bandColors[band],
            size: group.map((s) => (s.student_id === activeStudent?.student_id ? 15 : 10)),
            line: {
              color: group.map((s) =>
                s.student_id === activeStudent?.student_id
                  ? palette.primarySeries
                  : palette.markerOutline,
              ),
              width: group.map((s) => (s.student_id === activeStudent?.student_id ? 2.5 : 1.2)),
            },
            opacity: 0.9,
          },
          hovertemplate:
            '<b>%{customdata[1]}</b> (%{customdata[0]})<br>' +
            'Attendance: %{x:.1f}% · Theory: %{customdata[2]}% · Labs: %{customdata[3]}%<br>' +
            'DSD: %{customdata[4]}% · DSA: %{customdata[5]}% · CO: %{customdata[6]}% · Math: %{customdata[7]}%<br>' +
            'Python: %{customdata[8]}% · SE: %{customdata[9]}% · UHV: %{customdata[10]}%<br>' +
            'CIE 1 → SEE Shift: %{customdata[11]} pts<extra></extra>',
        } as Data;
      })
      .filter((t): t is Data => t !== null);

    if (showRegression && yMetric === 'overall_avg' && analysis.regression.linePoints.length === 2) {
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: `OLS Fit (${analysis.regression.equation})`,
        x: analysis.regression.linePoints.map((p) => p.x),
        y: analysis.regression.linePoints.map((p) => p.y),
        line: { color: palette.primarySeries, width: 2, dash: 'dash' },
        hoverinfo: 'skip',
      });
    }

    return traces;
  }, [filteredStudents, yMetric, activeStudent, showRegression, analysis.regression, bandColors, palette]);

  const chartLayout: Partial<Layout> = useMemo(() => {
    const shapes: Layout['shapes'] = [];
    if (showThresholds) {
      const yThresh = isLabMetric(yMetric)
        ? analysis.labConfig.supportThresholdPct
        : thresholds.marksThreshold;
      shapes.push(
        {
          type: 'line',
          x0: thresholds.attendanceThreshold,
          x1: thresholds.attendanceThreshold,
          y0: 0,
          y1: 100,
          line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
        },
        {
          type: 'line',
          x0: 40,
          x1: 102,
          y0: yThresh,
          y1: yThresh,
          line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
        },
      );
    }

    return {
      xaxis: {
        title: { text: 'Attendance (%)' },
        range: [44, 102],
      },
      yaxis: {
        title: { text: yAxisTitle },
        range: [12, 103],
      },
      shapes,
      hovermode: 'closest',
      margin: { t: 46, r: 22, b: 50, l: 56 },
    };
  }, [yAxisTitle, yMetric, showThresholds, thresholds, analysis.labConfig.supportThresholdPct, palette]);

  const handlePlotClick = (event: PlotMouseEvent) => {
    const point = event.points?.[0];
    const custom = (point as unknown as { customdata?: string[] })?.customdata;
    if (custom && typeof custom[0] === 'string') {
      onSelectStudent(custom[0]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls Ribbon */}
      <div className="surface-card rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-muted)]">Theory Performance Band</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                'ALL',
                'Strong performance',
                'Developing performance',
                'Academic support review',
              ] as const
            ).map((band) => (
              <button
                key={band}
                type="button"
                onClick={() => setBandFilter(band)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bandFilter === band
                    ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {band === 'ALL' ? `All (${analysis.studentCount})` : band}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-5">
          <div>
            <label
              htmlFor="constellation-y-axis"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Vertical Axis Metric
            </label>
            <select
              id="constellation-y-axis"
              value={yMetric}
              onChange={(e) => setYMetric(e.target.value as YMetric)}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-text)]"
            >
              <optgroup label="Theory Subjects (CIE 1 / CIE 2 / SEE)">
                <option value="overall_avg">Overall Theory Average (7 Subjects)</option>
                {SUBJECTS.map((subj) => (
                  <option key={subj.key} value={subj.key}>
                    {subj.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Practical Labs (Separate Category)">
                <option value="lab_avg_pct">Practical Lab Overall (%)</option>
                {LABS.map((lab) => (
                  <option key={lab.key} value={lab.key}>
                    {lab.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="w-44">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-1.5">
              <span>Min Attendance</span>
              <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                {minAttendance}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={minAttendance}
              onChange={(e) => setMinAttendance(Number(e.target.value))}
              className="pulseline-range w-full"
            />
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showRegression}
                onChange={(e) => setShowRegression(e.target.checked)}
                className="accent-[#A3CF15]"
              />
              Regression Fit
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showThresholds}
                onChange={(e) => setShowThresholds(e.target.checked)}
                className="accent-[#E87461]"
              />
              Thresholds
            </label>
          </div>
        </div>
      </div>

      {/* Constellation Canvas + Student Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 surface-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
                Student Constellation
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Showing {filteredStudents.length} of {analysis.studentCount} students · Click a
                point to focus
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              r = {analysis.correlations.keyPairs[0].r.toFixed(3)} · R² ={' '}
              {analysis.regression.rSquared.toFixed(3)}
            </span>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="h-[460px] flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-strong)] rounded-lg">
              <p className="text-sm text-[var(--text-secondary)]">
                No students match the current filter criteria.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBandFilter('ALL');
                  setMinAttendance(0);
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <PlotlyChart
              data={chartData}
              layout={chartLayout}
              className="w-full h-[460px]"
              onPointClick={handlePlotClick}
            />
          )}
        </div>

        <aside className="lg:col-span-4 surface-card rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Constellation Focus
              </span>
              <select
                aria-label="Select student in constellation"
                value={activeStudent?.student_id ?? ''}
                onChange={(e) => onSelectStudent(e.target.value)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-[195px]"
              >
                {analysis.students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.student_id} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            {activeStudent ? (
              <div className="mt-4 space-y-4">
                <div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    {activeStudent.student_id} · {activeStudent.performance_band}
                  </div>
                  <h3 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--text-primary)]">
                    {activeStudent.name}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Theory Avg</div>
                    <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[var(--accent-text)]">
                      {activeStudent.overall_avg.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Lab Avg</div>
                    <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
                      {activeStudent.lab_avg_pct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Attendance</div>
                    <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
                      {activeStudent.attendance.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    7 Theory Subjects (CIE 1 / CIE 2 / SEE Mean)
                  </div>
                  {SUBJECTS.map((subj) => {
                    const val = activeStudent.subjectAvgs[subj.key];
                    return (
                      <div key={subj.key} className="space-y-1">
                        <div className="flex justify-between text-xs gap-2">
                          <span className="text-[var(--text-secondary)] truncate" title={subj.label}>
                            {subj.label}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium shrink-0">
                            {val.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-fill)] rounded-full transition-all duration-150"
                            style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  {LABS.map((lab) => (
                    <div key={lab.key} className="flex justify-between">
                      <span className="font-sans text-[var(--text-muted)]">{lab.label}</span>
                      <span>{activeStudent.labScores[lab.key].pct.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-6 text-sm text-[var(--text-muted)]">
                Select a student point to inspect.
              </p>
            )}
          </div>

          {activeStudent && (
            <button
              type="button"
              onClick={() => onInspectStudent(activeStudent.student_id)}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--bg-editorial)] text-[var(--text-editorial)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Open Full Student Dossier <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
