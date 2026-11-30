import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarCheck2, RotateCcw } from 'lucide-react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getChartPalette } from '../../lib/chartTheme';
import { DEFAULT_SUPPORT_THRESHOLDS } from '../../lib/riskDetection';
import { useTheme } from '../../lib/themeContext';
import { CohortAnalysis, LABS, SUBJECTS, SupportThresholds } from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface AttendanceSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
  onChangeThresholds: (next: SupportThresholds) => void;
  onInspectStudent: (studentId: string) => void;
}

type AttFilter = 'ALL' | 'LOW_THEORY' | 'LOW_LAB' | 'ON_TRACK';

export function AttendanceSection({
  analysis,
  thresholds,
  onChangeThresholds,
  onInspectStudent,
}: AttendanceSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);
  const [attFilter, setAttFilter] = useState<AttFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { attendanceSummary, labConfig } = analysis;
  const minAtt = thresholds.attendanceThreshold;
  const minLabAtt = labConfig.labAttendanceThresholdPct;

  const lowTheoryStudents = useMemo(
    () => analysis.students.filter((s) => s.attendance < minAtt),
    [analysis.students, minAtt],
  );
  const lowLabStudents = useMemo(
    () => analysis.students.filter((s) => s.lab_attendance_avg < minLabAtt),
    [analysis.students, minLabAtt],
  );

  // 1. Attendance by Subject (7 Theory Subjects)
  const reversedSubjects = [...SUBJECTS].reverse();
  const subjectAttChartData: Data[] = [
    {
      type: 'bar',
      orientation: 'h',
      name: 'Mean Attendance (%)',
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => attendanceSummary.subjectStats[s.key].mean),
      marker: { color: palette.primarySeries },
      hovertemplate: '%{y}<br>Mean Attendance: %{x:.1f}%<extra></extra>',
    },
    {
      type: 'bar',
      orientation: 'h',
      name: 'Median Attendance (%)',
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => attendanceSummary.subjectStats[s.key].median),
      marker: { color: palette.tertiarySeries },
      hovertemplate: '%{y}<br>Median Attendance: %{x:.1f}%<extra></extra>',
    },
  ];

  const subjectAttLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.25,
    xaxis: { title: { text: 'Attendance (%)' }, range: [0, 102] },
    yaxis: { showgrid: false, automargin: true },
    shapes: [
      {
        type: 'line',
        x0: minAtt,
        x1: minAtt,
        y0: -0.5,
        y1: SUBJECTS.length - 0.5,
        line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
      },
    ],
    margin: { t: 38, r: 16, b: 44, l: 188 },
  };

  // 2. Attendance by Lab (Separate from Theory)
  const labAttChartData: Data[] = [
    {
      type: 'bar',
      name: 'Lab Mean Attendance (%)',
      x: LABS.map((l) => l.label),
      y: LABS.map((l) => attendanceSummary.labStats[l.key].mean),
      marker: { color: palette.secondarySeries },
      hovertemplate: '%{x}<br>Mean Attendance: %{y:.1f}%<extra></extra>',
    },
    {
      type: 'bar',
      name: 'Lab Median Attendance (%)',
      x: LABS.map((l) => l.label),
      y: LABS.map((l) => attendanceSummary.labStats[l.key].median),
      marker: { color: palette.tertiarySeries },
      hovertemplate: '%{x}<br>Median Attendance: %{y:.1f}%<extra></extra>',
    },
  ];

  const labAttLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.3,
    yaxis: { title: { text: 'Lab Attendance (%)' }, range: [0, 102] },
    shapes: [
      {
        type: 'line',
        x0: -0.5,
        x1: 2.5,
        y0: minLabAtt,
        y1: minLabAtt,
        line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
      },
    ],
    margin: { t: 40, r: 16, b: 44, l: 50 },
  };

  // 3. Attendance Trends (CIE 1 Window -> CIE 2 Window -> SEE Window)
  const trendData: Data[] = [
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Cohort Theory Attendance Mean',
      x: ['CIE 1 Window', 'CIE 2 Window', 'SEE Window'],
      y: [
        attendanceSummary.trendMeans.cie1,
        attendanceSummary.trendMeans.cie2,
        attendanceSummary.trendMeans.see,
      ],
      line: { color: palette.primarySeries, width: 3.5 },
      marker: { size: 9, color: palette.primarySeries },
      hovertemplate: '%{x}<br>Mean: %{y:.2f}%<extra></extra>',
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Threshold Reference',
      x: ['CIE 1 Window', 'CIE 2 Window', 'SEE Window'],
      y: [minAtt, minAtt, minAtt],
      line: { color: palette.thresholdLine, width: 1.5, dash: 'dot' },
      marker: { size: 4, color: palette.thresholdLine },
      hoverinfo: 'skip',
    },
  ];

  const trendLayout: Partial<Layout> = {
    yaxis: { title: { text: 'Attendance (%)' }, range: [50, 102] },
    margin: { t: 44, r: 16, b: 44, l: 50 },
  };

  // 4. Attendance Distribution (Theory vs Lab Histogram)
  const distData: Data[] = [
    {
      type: 'histogram',
      name: 'Theory Attendance',
      x: analysis.students.map((s) => s.attendance),
      opacity: 0.72,
      nbinsx: 10,
      marker: { color: palette.primarySeries, line: { color: palette.markerOutline, width: 1 } },
    },
    {
      type: 'histogram',
      name: 'Practical Lab Attendance',
      x: analysis.students.map((s) => s.lab_attendance_avg),
      opacity: 0.55,
      nbinsx: 10,
      marker: { color: palette.secondarySeries, line: { color: palette.markerOutline, width: 1 } },
    },
  ];

  const distLayout: Partial<Layout> = {
    barmode: 'overlay',
    xaxis: { title: { text: 'Attendance (%)' }, range: [40, 102] },
    yaxis: { title: { text: 'Student Count' } },
    margin: { t: 44, r: 16, b: 44, l: 48 },
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analysis.students
      .filter((s) => {
        if (attFilter === 'LOW_THEORY' && s.attendance >= minAtt) return false;
        if (attFilter === 'LOW_LAB' && s.lab_attendance_avg >= minLabAtt) return false;
        if (attFilter === 'ON_TRACK' && (s.attendance < minAtt || s.lab_attendance_avg < minLabAtt)) {
          return false;
        }
        if (q && !s.name.toLowerCase().includes(q) && !s.student_id.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.attendance - b.attendance);
  }, [analysis.students, attFilter, minAtt, minLabAtt, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header & Configurable Minimum Attendance Threshold */}
      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-text)]">
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>Theory Attendance &amp; Separate Practical Lab Attendance</span>
            </div>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
              Attendance Analytics — Subject, Lab &amp; Session Breakdown
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tracks overall attendance, subject-wise theory attendance (40 classes/subject),
              separate lab attendance (20 sessions/lab), present/absent counts, and term trends
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="w-56 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">Min Theory Attendance</span>
                <span className="font-mono font-semibold text-[var(--coral-text)]">{minAtt}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={1}
                value={minAtt}
                onChange={(e) =>
                  onChangeThresholds({ ...thresholds, attendanceThreshold: Number(e.target.value) })
                }
                className="pulseline-range w-full"
              />
            </div>
            <button
              type="button"
              onClick={() => onChangeThresholds(DEFAULT_SUPPORT_THRESHOLDS)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset (75%)
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip: Overall Theory %, Overall Lab %, Present/Absent Counts, Low-Attendance Warnings */}
      <section className="surface-card rounded-xl px-6 py-4 grid grid-cols-2 lg:grid-cols-5 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        <div className="pt-2 lg:pt-0">
          <div className="text-xs text-[var(--text-muted)]">Overall Theory Attendance</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {attendanceSummary.overallTheoryStats.mean.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            σ {attendanceSummary.overallTheoryStats.populationStdDev.toFixed(1)} · Med{' '}
            {attendanceSummary.overallTheoryStats.median.toFixed(1)}%
          </div>
        </div>

        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Theory Present / Absent</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--accent-text)]">
            {attendanceSummary.cohortTheoryCounts.present.toLocaleString()}{' '}
            <span className="text-sm font-normal text-[var(--coral-text)]">
              / {attendanceSummary.cohortTheoryCounts.absent.toLocaleString()}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            of {attendanceSummary.cohortTheoryCounts.total.toLocaleString()} class sessions
          </div>
        </div>

        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Separate Lab Attendance</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {attendanceSummary.overallLabStats.mean.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            Present {attendanceSummary.cohortLabCounts.present} / Absent{' '}
            {attendanceSummary.cohortLabCounts.absent}
          </div>
        </div>

        <div className="pt-2 lg:pt-0 lg:pl-6">
          <div className="text-xs text-[var(--text-muted)]">Attendance Trend (CIE 1 → SEE)</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
            {attendanceSummary.trendMeans.delta13 >= 0 ? '+' : ''}
            {attendanceSummary.trendMeans.delta13.toFixed(1)} pts
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            {attendanceSummary.trendMeans.cie1.toFixed(1)}% →{' '}
            {attendanceSummary.trendMeans.see.toFixed(1)}%
          </div>
        </div>

        <div className="pt-2 lg:pt-0 lg:pl-6 col-span-2 lg:col-span-1">
          <div className="text-xs text-[var(--text-muted)]">Low-Attendance Warnings</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--coral-text)]">
            {lowTheoryStudents.length} theory{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">
              · {lowLabStudents.length} lab
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            Theory &lt;{minAtt}% · Lab &lt;{minLabAtt}%
          </div>
        </div>
      </section>

      {/* Attendance by Subject & Attendance by Lab Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Attendance by Theory Subject (7 Courses)
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-2">
            Mean vs. median attendance percentage with {minAtt}% minimum threshold line
          </p>
          <PlotlyChart data={subjectAttChartData} layout={subjectAttLayout} className="w-full h-[350px]" />
        </div>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Attendance by Practical Lab (Separate Category)
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-2">
            Python Lab, DSA Lab, and DSD Lab attendance tracked independently from theory
          </p>
          <PlotlyChart data={labAttChartData} layout={labAttLayout} className="w-full h-[350px]" />
        </div>
      </div>

      {/* Attendance Trends & Attendance Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Term Attendance Trend (CIE 1 → CIE 2 → SEE Windows)
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-2">
            Period-by-period cohort attendance across examination intervals
          </p>
          <PlotlyChart data={trendData} layout={trendLayout} className="w-full h-[320px]" />
        </div>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Theory vs. Practical Lab Attendance Distribution
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-2">
            Overlaid cohort distributions comparing theory and practical session attendance
          </p>
          <PlotlyChart data={distData} layout={distLayout} className="w-full h-[320px]" />
        </div>
      </div>

      {/* Student-Wise Attendance Ledger + Low-Attendance Warnings */}
      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
              Student Attendance Comparison &amp; Present/Absent Ledger
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Showing {filteredStudents.length} of {analysis.studentCount} students · Theory (280
              classes) and Labs (60 sessions) tracked separately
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
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'LOW_THEORY', label: `Low Theory (<${minAtt}%)` },
                  { id: 'LOW_LAB', label: `Low Lab (<${minLabAtt}%)` },
                  { id: 'ON_TRACK', label: 'On Track' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAttFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    attFilter === f.id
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

        <div className="overflow-x-auto max-h-[430px]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 bg-[var(--bg-surface)]">
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-3 pr-3 font-medium">ID</th>
                <th className="py-3 pr-3 font-medium">Student</th>
                <th className="py-3 px-2 font-medium text-right">Theory %</th>
                <th className="py-3 px-2 font-medium text-right">Theory P / A</th>
                <th className="py-3 px-2 font-medium text-right">CIE1→SEE Att</th>
                <th className="py-3 px-2 font-medium text-right">Lab %</th>
                <th className="py-3 px-2 font-medium text-right">Lab P / A</th>
                <th className="py-3 px-2 font-medium">Warning Status</th>
                <th className="py-3 pl-3 font-medium text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredStudents.map((st) => {
                const lowTh = st.attendance < minAtt;
                const lowLb = st.lab_attendance_avg < minLabAtt;
                const warningText =
                  lowTh && lowLb
                    ? 'Low theory & lab attendance'
                    : lowTh
                      ? `Theory attendance below ${minAtt}%`
                      : lowLb
                        ? `Lab attendance below ${minLabAtt}%`
                        : 'Attendance on track';

                return (
                  <tr key={st.student_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {st.student_id}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                      {st.name}
                    </td>
                    <td
                      className={`py-2.5 px-2 font-mono tabular-nums text-right font-semibold ${
                        lowTh ? 'text-[var(--coral-text)]' : 'text-[var(--accent-text)]'
                      }`}
                    >
                      {st.attendance.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                      {st.theory_present_count} / {st.theory_absent_count}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                      {st.attendance_trend_delta >= 0 ? '+' : ''}
                      {st.attendance_trend_delta.toFixed(1)}
                    </td>
                    <td
                      className={`py-2.5 px-2 font-mono tabular-nums text-right font-semibold ${
                        lowLb ? 'text-[var(--coral-text)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {st.lab_attendance_avg.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                      {st.lab_present_count} / {st.lab_absent_count}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-xs ${
                        lowTh || lowLb ? 'text-[var(--coral-text)] font-medium' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {warningText}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(st.student_id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                      >
                        Dossier <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
