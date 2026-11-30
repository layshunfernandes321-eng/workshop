import { ChangeEvent, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { serializeStudentsToCsv } from '../../lib/dataLoader';
import {
  CleaningReport,
  CohortAnalysis,
  LABS,
  REQUIRED_COLUMNS,
  StudentRaw,
  SUBJECTS,
} from '../../lib/types';

interface DataWorkspaceSectionProps {
  rawStudents: StudentRaw[];
  analysis: CohortAnalysis;
  cleaningReport: CleaningReport;
  datasetSourceLabel: string;
  uploadError: string | null;
  onUploadCsvText: (csvText: string, sourceLabel: string) => void;
  onResetDefault: () => void;
  onInspectStudent: (studentId: string) => void;
}

// 43-column sample messy CSV: student_id, name, attendance, att_cie1..see, 7x3 theory marks, 7 subject attendances, 3x2 lab marks, 3 lab attendances
const SAMPLE_DIRTY_CSV = [
  REQUIRED_COLUMNS.join(','),
  'STU-2001,Maya Krishnan,92,90,92,94,84,88,91,82,86,89,79,82,86,85,87,90,91,93,95,88,90,92,90,91,94,92.5,90.0,90.0,92.5,95.0,92.5,95.0,46,48,44,45,42,46,95.0,90.0,90.0',
  'STU-2002,Liam Chen,112,78,80,82,72,75,78,68,,74,70,73,76,71,74,75,79,81,84,74,77,78,82,84,85,77.5,80.0,75.0,80.0,82.5,80.0,82.5,41,40,39,42,38,41,85.0,80.0,80.0',
  'STU-2002,Liam Chen Duplicate,80,80,80,80,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,80.0,80.0,80.0,80.0,80.0,80.0,80.0,25,25,25,25,25,25,80.0,80.0,80.0',
  'STU-2003,Zara Ahmed,64,68,64,60,34,-5,38,39,41,37,42,40,39,35,36,38,44,46,45,40,39,41,49,50,48,62.5,65.0,60.0,62.5,67.5,65.0,65.0,22,19,24,20,21,18,65.0,60.0,55.0',
  'STU-2004,Noah Kapoor,81,79,81,83,62,67,72,58,64,69,65,68,74,60,64,67,69,73,78,66,70,72,74,76,79,80.0,82.5,77.5,80.0,82.5,82.5,85.0,38,41,36,38,35,39,85.0,80.0,80.0',
  'STU-2005,Elena Roy,73,77,73,69,45,42,39,48,44,41,51,47,43,44,41,38,53,50,47,49,46,44,58,56,54,72.5,72.5,70.0,72.5,75.0,72.5,75.0,31,29,28,27,30,28,70.0,65.0,108',
].join('\n');

export function DataWorkspaceSection({
  rawStudents,
  analysis,
  cleaningReport,
  datasetSourceLabel,
  uploadError,
  onUploadCsvText,
  onResetDefault,
  onInspectStudent,
}: DataWorkspaceSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tableFilter, setTableFilter] = useState('');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      onUploadCsvText(content, `Uploaded: ${file.name}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadCleanedCsv = () => {
    const csv = serializeStudentsToCsv(rawStudents);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'attendance_max_cleaned_students.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredStudents = analysis.students.filter((st) => {
    const q = tableFilter.trim().toLowerCase();
    if (!q) return true;
    return st.name.toLowerCase().includes(q) || st.student_id.toLowerCase().includes(q);
  });

  const { labConfig } = analysis;

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
              Data Workspace &amp; Validation Engine
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Active dataset:{' '}
              <span className="text-[var(--text-primary)] font-medium">{datasetSourceLabel}</span>{' '}
              · {rawStudents.length} valid records · 7 theory subjects (CIE 1/CIE 2/SEE + subject
              attendance) + 3 labs (marks + lab attendance) · 43 columns
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-fill-hover)] transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV
            </button>
            <button
              type="button"
              onClick={() => onUploadCsvText(SAMPLE_DIRTY_CSV, 'Sample Messy CSV (Cleaned)')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Test Cleaning Demo CSV
            </button>
            <button
              type="button"
              onClick={onResetDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default Dataset
            </button>
            <button
              type="button"
              onClick={handleDownloadCleanedCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-editorial)] text-[var(--text-editorial)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Cleaned CSV
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="mt-4 bg-[var(--coral-soft)] border border-[var(--coral-text)] rounded-lg p-4 text-xs text-[var(--text-primary)]">
            <span className="font-semibold text-[var(--coral-text)]">CSV Validation Error: </span>
            {uploadError} The previous valid dataset remains active.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 editorial-card rounded-xl p-6 space-y-4">
          <div className="text-xs font-medium text-[var(--text-editorial-muted)]">
            Validation &amp; Cleaning Summary
          </div>
          <div className="grid grid-cols-2 gap-4 font-mono tabular-nums">
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">Rows Read</div>
              <div className="text-2xl font-semibold">{cleaningReport.totalRowsRead}</div>
            </div>
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                Valid Records
              </div>
              <div className="text-2xl font-semibold">{cleaningReport.validRowsOutput}</div>
            </div>
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                Duplicates Removed
              </div>
              <div className="text-xl font-semibold">{cleaningReport.duplicatesRemoved}</div>
            </div>
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                Missing Imputed
              </div>
              <div className="text-xl font-semibold">{cleaningReport.missingValuesImputed}</div>
            </div>
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                Out-of-Range Clamped
              </div>
              <div className="text-xl font-semibold">{cleaningReport.outOfRangeClamped}</div>
            </div>
            <div>
              <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                Rows Dropped
              </div>
              <div className="text-xl font-semibold">{cleaningReport.rowsDropped}</div>
            </div>
          </div>

          <div className="pt-3 border-t border-current/15 text-xs text-[var(--text-editorial-muted)] leading-relaxed space-y-1">
            <div>
              Theory (0–100): <span className="font-mono">_cie1, _cie2, _see, _attendance</span>{' '}
              for{' '}
              <span className="font-mono">
                dsd, dsa, computer_organisation, mathematics, python, software_engineering, uhv
              </span>{' '}
              plus <span className="font-mono">attendance, att_cie1, att_cie2, att_see</span>.
            </div>
            <div>
              Practical Labs (separate):{' '}
              <span className="font-mono">_continuous (0–{labConfig.continuousMax})</span>,{' '}
              <span className="font-mono">_exam (0–{labConfig.examMax})</span> &amp;{' '}
              <span className="font-mono">_attendance (0–100)</span> for{' '}
              <span className="font-mono">python_lab, dsa_lab, dsd_lab</span>.
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 surface-card rounded-xl p-6">
          <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)] mb-3">
            Cleaning Change Log ({cleaningReport.changes.length})
          </h3>
          {cleaningReport.changes.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-4">
              Zero anomalies detected. Every theory and lab field satisfied schema, type,
              uniqueness, and configured boundary rules cleanly.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
              {cleaningReport.changes.map((chg, idx) => (
                <div
                  key={idx}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <div>
                    <span className="font-mono font-semibold text-[var(--accent-text)]">
                      Row {chg.rowNumber}
                    </span>{' '}
                    ·{' '}
                    <span className="font-mono text-[var(--text-primary)]">{chg.studentId}</span> ·{' '}
                    <span className="text-[var(--text-muted)]">{chg.field}</span> — {chg.issue}
                  </div>
                  <div className="text-[var(--text-secondary)] shrink-0">{chg.action}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="surface-card rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Active Student Ledger (7 Theory Subjects &amp; 3 Practical Labs)
          </h3>
          <input
            type="text"
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            placeholder="Filter table by name or ID..."
            className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-text)]"
          />
        </div>

        <div className="overflow-x-auto max-h-[450px]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 bg-[var(--bg-surface)]">
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-3 pr-3 font-medium">ID</th>
                <th className="py-3 pr-3 font-medium">Name</th>
                <th className="py-3 px-2 font-medium text-right whitespace-nowrap">Theory Att</th>
                {SUBJECTS.map((subj) => (
                  <th
                    key={subj.key}
                    className="py-3 px-2 font-medium text-right whitespace-nowrap"
                    title={`${subj.label} (Theory)`}
                  >
                    {subj.shortLabel}
                  </th>
                ))}
                <th className="py-3 px-2 font-medium text-right whitespace-nowrap">Theory Avg</th>
                <th className="py-3 px-2 font-medium text-right whitespace-nowrap">Lab Att</th>
                {LABS.map((lab) => (
                  <th
                    key={lab.key}
                    className="py-3 px-2 font-medium text-right whitespace-nowrap"
                    title={`${lab.label} (Practical)`}
                  >
                    {lab.shortLabel}
                  </th>
                ))}
                <th className="py-3 px-2 font-medium text-right whitespace-nowrap">Lab Avg</th>
                <th className="py-3 pl-3 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredStudents.map((st) => (
                <tr key={st.student_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[var(--text-muted)] whitespace-nowrap">
                    {st.student_id}
                  </td>
                  <td className="py-2.5 pr-3 text-[var(--text-primary)] font-medium whitespace-nowrap">
                    {st.name}
                  </td>
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)] whitespace-nowrap">
                    {st.attendance.toFixed(1)}%
                  </td>
                  {SUBJECTS.map((subj) => (
                    <td
                      key={subj.key}
                      className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]"
                    >
                      {st.subjectAvgs[subj.key].toFixed(1)}
                    </td>
                  ))}
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right font-semibold text-[var(--accent-text)]">
                    {st.overall_avg.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)] whitespace-nowrap">
                    {st.lab_attendance_avg.toFixed(1)}%
                  </td>
                  {LABS.map((lab) => (
                    <td
                      key={lab.key}
                      className="py-2.5 px-2 font-mono tabular-nums text-right text-[var(--text-secondary)]"
                    >
                      {st.labScores[lab.key].pct.toFixed(1)}%
                    </td>
                  ))}
                  <td className="py-2.5 px-2 font-mono tabular-nums text-right font-semibold text-[var(--text-primary)]">
                    {st.lab_avg_pct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectStudent(st.student_id)}
                      className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Dossier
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
