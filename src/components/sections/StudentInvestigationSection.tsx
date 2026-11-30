import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getLabLabel, getSubjectExamCols, getSubjectLabel } from '../../lib/analysis';
import { getChartPalette } from '../../lib/chartTheme';
import { evaluateStudentSupport, getLabStatusSummary } from '../../lib/riskDetection';
import { useTheme } from '../../lib/themeContext';
import { CohortAnalysis, LABS, SUBJECTS, SupportThresholds } from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface StudentInvestigationSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
  selectedStudentId: string;
  onSelectStudent: (studentId: string) => void;
}

export function StudentInvestigationSection({
  analysis,
  thresholds,
  selectedStudentId,
  onSelectStudent,
}: StudentInvestigationSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);
  const [query, setQuery] = useState('');

  const matchingStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return analysis.students;
    return analysis.students.filter(
      (s) => s.name.toLowerCase().includes(q) || s.student_id.toLowerCase().includes(q),
    );
  }, [analysis.students, query]);

  const student =
    analysis.students.find((s) => s.student_id === selectedStudentId) ?? analysis.students[0];

  if (!student) {
    return (
      <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-muted)]">
        No student records available to investigate.
      </div>
    );
  }

  const { labConfig } = analysis;
  const support = evaluateStudentSupport(student, thresholds, labConfig);

  const reversedSubjects = [...SUBJECTS].reverse();
  const subjectCompData: Data[] = [
    {
      type: 'bar',
      orientation: 'h',
      name: student.name,
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => student.subjectAvgs[s.key]),
      marker: { color: palette.primarySeries },
      hovertemplate: '%{y}<br>Student: %{x:.1f}%<extra></extra>',
    },
    {
      type: 'bar',
      orientation: 'h',
      name: 'Class Mean',
      y: reversedSubjects.map((s) => s.label),
      x: reversedSubjects.map((s) => analysis.subjectStats[s.key].mean),
      marker: { color: palette.tertiarySeries },
      hovertemplate: '%{y}<br>Class Mean: %{x:.1f}%<extra></extra>',
    },
  ];

  const subjectCompLayout: Partial<Layout> = {
    barmode: 'group',
    bargap: 0.25,
    xaxis: { range: [0, 100], title: { text: 'Theory Marks (%)' } },
    yaxis: { showgrid: false, automargin: true },
    margin: { t: 36, r: 16, b: 42, l: 185 },
  };

  const progressionData: Data[] = SUBJECTS.map((subj, idx) => {
    const [c1, c2, seeCol] = getSubjectExamCols(subj.key);
    return {
      type: 'scatter',
      mode: 'lines+markers',
      name: subj.shortLabel,
      x: ['CIE 1', 'CIE 2', 'SEE'],
      y: [student[c1], student[c2], student[seeCol]],
      line: { color: palette.series7[idx], width: 2.2 },
      marker: { size: 7, color: palette.series7[idx] },
      hovertemplate: `${subj.label} %{x}: %{y:.1f}%<extra></extra>`,
    };
  });

  const progressionLayout: Partial<Layout> = {
    yaxis: { range: [0, 100], title: { text: 'Marks (%)' } },
    margin: { t: 54, r: 16, b: 42, l: 48 },
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Student Directory */}
      <aside className="lg:col-span-4 surface-card rounded-xl p-5">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by student name or ID..."
            className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-text)]"
          />
        </div>

        <div className="mt-3 text-xs text-[var(--text-muted)]">
          Showing {matchingStudents.length} of {analysis.studentCount} students
        </div>

        <div className="mt-3 max-h-[680px] overflow-y-auto divide-y divide-[var(--border-subtle)] pr-1">
          {matchingStudents.length === 0 ? (
            <p className="py-6 text-xs text-[var(--text-muted)] text-center">
              No matching students found.
            </p>
          ) : (
            matchingStudents.map((st) => {
              const isSelected = st.student_id === student.student_id;
              const stSupport = evaluateStudentSupport(st, thresholds, labConfig);
              return (
                <button
                  key={st.student_id}
                  type="button"
                  onClick={() => onSelectStudent(st.student_id)}
                  className={`w-full py-3 px-3 text-left rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)]'
                      : 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium truncate ${
                        isSelected ? 'text-[var(--accent-ink)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {st.name}
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold shrink-0">
                      {st.overall_avg.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className={isSelected ? 'opacity-80' : 'text-[var(--text-muted)]'}>
                      {st.student_id} · Lab {st.lab_avg_pct.toFixed(0)}% · Att{' '}
                      {st.attendance.toFixed(0)}%
                    </span>
                    <span
                      className={
                        isSelected
                          ? 'font-semibold'
                          : stSupport.flagged
                            ? 'text-[var(--coral-text)]'
                            : 'text-[var(--text-muted)]'
                      }
                    >
                      {stSupport.flagged ? stSupport.priority : 'On track'}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Student Dossier */}
      <div className="lg:col-span-8 space-y-6">
        <section className="editorial-card rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-[var(--text-editorial-muted)]">
                {student.student_id} · {student.performance_band} · {student.trajectory_label}
              </div>
              <h2 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
                {student.name}
              </h2>
            </div>

            <div className="text-right">
              <div className="text-xs text-[var(--text-editorial-muted)]">
                Support Indicator Status
              </div>
              <div className="mt-1 text-sm font-semibold">{support.priority}</div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-current/15 grid grid-cols-2 sm:grid-cols-5 gap-5">
            <div>
              <div className="text-xs text-[var(--text-editorial-muted)]">Theory Average</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold">
                {student.overall_avg.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-editorial-muted)]">
                {student.total_marks.toFixed(0)} / {student.max_total_marks}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-editorial-muted)]">Theory Attendance</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold">
                {student.attendance.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-editorial-muted)]">
                P {student.theory_present_count} / A {student.theory_absent_count}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-editorial-muted)]">Lab Average</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold">
                {student.lab_avg_pct.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-editorial-muted)]">
                {student.lab_total_marks.toFixed(0)} / {student.lab_max_total_marks}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-editorial-muted)]">Lab Attendance</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold">
                {student.lab_attendance_avg.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-editorial-muted)]">
                P {student.lab_present_count} / A {student.lab_absent_count}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-editorial-muted)]">CIE 1 → SEE</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold">
                {student.cie1_to_see_delta >= 0 ? '+' : ''}
                {student.cie1_to_see_delta.toFixed(1)} pts
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-editorial-muted)]">
                1→2: {student.cie1_to_cie2_delta >= 0 ? '+' : ''}
                {student.cie1_to_cie2_delta.toFixed(1)} · 2→SEE:{' '}
                {student.cie2_to_see_delta >= 0 ? '+' : ''}
                {student.cie2_to_see_delta.toFixed(1)}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="surface-card rounded-xl p-5">
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-1">
              7-Subject Theory Comparison vs. Cohort
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-2">
              Strongest: {getSubjectLabel(student.strongest_subject)} · Attention:{' '}
              {getSubjectLabel(student.attention_subject)}
            </p>
            <PlotlyChart
              data={subjectCompData}
              layout={subjectCompLayout}
              className="w-full h-[330px]"
            />
          </div>

          <div className="surface-card rounded-xl p-5">
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-1">
              Exam Sequence (CIE 1 → CIE 2 → SEE)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-2">
              Individual subject progression across internal and semester-end exams
            </p>
            <PlotlyChart
              data={progressionData}
              layout={progressionLayout}
              className="w-full h-[330px]"
            />
          </div>
        </div>

        {/* Theory Examination Matrix */}
        <div className="surface-card rounded-xl p-5 sm:p-6">
          <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-4">
            Theory Examination Matrix — CIE 1, CIE 2 &amp; SEE (All 7 Subjects)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th className="py-2.5 text-left font-medium">Theory Subject</th>
                  <th className="py-2.5 text-right font-medium">CIE 1</th>
                  <th className="py-2.5 text-right font-medium">CIE 2</th>
                  <th className="py-2.5 text-right font-medium">SEE</th>
                  <th className="py-2.5 text-right font-medium">CIE 1→2</th>
                  <th className="py-2.5 text-right font-medium">CIE 2→SEE</th>
                  <th className="py-2.5 text-right font-medium">Student Avg</th>
                  <th className="py-2.5 text-right font-medium">Class Avg</th>
                  <th className="py-2.5 text-right font-medium">Att (P/T)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                {SUBJECTS.map((subj) => {
                  const [c1, c2, seeCol] = getSubjectExamCols(subj.key);
                  const d12 = student[c2] - student[c1];
                  const d2see = student[seeCol] - student[c2];
                  const subjAtt = student.subjectAttendance[subj.key];
                  return (
                    <tr key={subj.key}>
                      <td className="py-2.5 font-sans text-[var(--text-primary)] font-medium">
                        {subj.label}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {student[c1].toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {student[c2].toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {student[seeCol].toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-[var(--text-muted)]">
                        {d12 >= 0 ? '+' : ''}
                        {d12.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-[var(--text-muted)]">
                        {d2see >= 0 ? '+' : ''}
                        {d2see.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-[var(--accent-text)] font-semibold">
                        {student.subjectAvgs[subj.key].toFixed(1)}%
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-muted)]">
                        {analysis.subjectStats[subj.key].mean.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 text-right text-xs ${
                          subjAtt.pct < thresholds.attendanceThreshold
                            ? 'text-[var(--coral-text)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {subjAtt.pct.toFixed(0)}% ({subjAtt.present}/{subjAtt.total})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Separate Practical Lab Profile */}
        <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
                Practical Lab Profile (Separate from Theory)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Strongest: {getLabLabel(student.strongest_lab)} · Status:{' '}
                {getLabStatusSummary(student, labConfig)}
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[var(--accent-text)]">
              Lab Overall: {student.lab_avg_pct.toFixed(1)}% ({student.lab_total_marks.toFixed(0)} /{' '}
              {student.lab_max_total_marks})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th className="py-2 text-left font-medium">Practical Lab</th>
                  <th className="py-2 text-right font-medium">
                    {labConfig.continuousLabel} (/{labConfig.continuousMax})
                  </th>
                  <th className="py-2 text-right font-medium">
                    {labConfig.examLabel} (/{labConfig.examMax})
                  </th>
                  <th className="py-2 text-right font-medium">
                    Total (/{labConfig.continuousMax + labConfig.examMax})
                  </th>
                  <th className="py-2 text-right font-medium">Student %</th>
                  <th className="py-2 text-right font-medium">Cohort Mean</th>
                  <th className="py-2 text-right font-medium">Lab Att (P/T)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                {LABS.map((lab) => {
                  const sc = student.labScores[lab.key];
                  const labAtt = student.labAttendance[lab.key];
                  return (
                    <tr key={lab.key}>
                      <td className="py-2.5 font-sans font-medium text-[var(--text-primary)]">
                        {lab.label}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {sc.continuous.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {sc.exam.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-secondary)]">
                        {sc.total.toFixed(1)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-semibold ${
                          sc.pct < labConfig.supportThresholdPct
                            ? 'text-[var(--coral-text)]'
                            : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {sc.pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 text-right text-[var(--text-muted)]">
                        {analysis.labStats[lab.key].mean.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 text-right text-xs ${
                          labAtt.pct < labConfig.labAttendanceThresholdPct
                            ? 'text-[var(--coral-text)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {labAtt.pct.toFixed(0)}% ({labAtt.present}/{labAtt.total})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Support Indicators */}
        <div className="surface-card rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
            Support Indicators &amp; Guidance
          </h3>

          {support.reasons.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs text-[var(--coral-text)] font-semibold">
                Trigger Reasons
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4 leading-relaxed">
                {support.reasons.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Meets all active thresholds (theory marks ≥ {thresholds.marksThreshold}%, theory
              attendance ≥ {thresholds.attendanceThreshold}%, CIE 1→SEE shift &gt; -
              {thresholds.declineThreshold ?? 3} pts, practical labs ≥{' '}
              {labConfig.supportThresholdPct}% marks and ≥ {labConfig.labAttendanceThresholdPct}%
              attendance).
            </p>
          )}

          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <div className="text-xs text-[var(--text-muted)] font-semibold">
              Support Suggestions
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4 leading-relaxed">
              {support.suggestions.map((sug, idx) => (
                <li key={idx}>{sug}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
