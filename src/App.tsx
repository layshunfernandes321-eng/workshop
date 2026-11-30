import { useCallback, useEffect, useMemo, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { analyzeCohort } from './lib/analysis';
import { loadAndValidateCsv, normalizeLabConfig } from './lib/dataLoader';
import { DEFAULT_SUPPORT_THRESHOLDS } from './lib/riskDetection';
import { ThemePreference, useTheme } from './lib/themeContext';
import {
  CleaningReport,
  DEFAULT_LAB_CONFIG,
  LabAssessmentConfig,
  StudentRaw,
  SupportThresholds,
} from './lib/types';
import { AttendanceSection } from './components/sections/AttendanceSection';
import { DataWorkspaceSection } from './components/sections/DataWorkspaceSection';
import { InsightStudioSection } from './components/sections/InsightStudioSection';
import { LabPerformanceSection } from './components/sections/LabPerformanceSection';
import { MathematicsLabSection } from './components/sections/MathematicsLabSection';
import { OverviewSection, SectionId } from './components/sections/OverviewSection';
import { PerformanceMapSection } from './components/sections/PerformanceMapSection';
import { StudentInvestigationSection } from './components/sections/StudentInvestigationSection';
import { SupportRadarSection } from './components/sections/SupportRadarSection';
import { TrajectorySection } from './components/sections/TrajectorySection';

const NAV_SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'performance-map', label: 'Performance Map' },
  { id: 'trajectory', label: 'Trajectory' },
  { id: 'lab-performance', label: 'Lab Performance' },
  { id: 'investigation', label: 'Student Investigation' },
  { id: 'math-lab', label: 'Mathematics Lab' },
  { id: 'support-radar', label: 'Support Radar' },
  { id: 'insight-studio', label: 'Insight Studio' },
  { id: 'data-workspace', label: 'Data Workspace' },
];

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
];

export default function App() {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [activeCsvText, setActiveCsvText] = useState<string>('');
  const [labConfig, setLabConfig] = useState<LabAssessmentConfig>(DEFAULT_LAB_CONFIG);
  const [datasetSourceLabel, setDatasetSourceLabel] = useState<string>(
    'Default Synthetic Cohort (data/student_performance.csv)',
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('STU-1001');
  const [thresholds, setThresholds] = useState<SupportThresholds>(DEFAULT_SUPPORT_THRESHOLDS);

  const loadDefaultDataset = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setUploadError(null);
    try {
      const res = await fetch('/api/default-dataset');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { csv?: string };
      if (!data.csv) {
        throw new Error('Dataset response missing CSV payload.');
      }
      const parsed = loadAndValidateCsv(data.csv, DEFAULT_LAB_CONFIG);
      if (!parsed.report.valid || parsed.students.length === 0) {
        throw new Error(parsed.report.error ?? 'Default dataset failed validation.');
      }
      setActiveCsvText(data.csv);
      setDatasetSourceLabel('Default Synthetic Cohort (data/student_performance.csv)');
      setSelectedStudentId(parsed.students[0].student_id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to load default dataset.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDefaultDataset();
  }, [loadDefaultDataset]);

  const validationResult = useMemo<{
    students: StudentRaw[];
    report: CleaningReport | null;
  }>(() => {
    if (!activeCsvText) return { students: [], report: null };
    const parsed = loadAndValidateCsv(activeCsvText, labConfig);
    return { students: parsed.students, report: parsed.report };
  }, [activeCsvText, labConfig]);

  const rawStudents = validationResult.students;
  const cleaningReport = validationResult.report;

  const handleUploadCsvText = (csvText: string, sourceLabel: string) => {
    const parsed = loadAndValidateCsv(csvText, labConfig);
    if (!parsed.report.valid || parsed.students.length === 0) {
      setUploadError(parsed.report.error ?? 'Uploaded CSV could not be validated.');
      return;
    }
    setUploadError(null);
    setActiveCsvText(csvText);
    setDatasetSourceLabel(sourceLabel);
    setSelectedStudentId(parsed.students[0].student_id);
  };

  const handleChangeLabConfig = (next: LabAssessmentConfig) => {
    setLabConfig(normalizeLabConfig(next));
  };

  const analysis = useMemo(() => {
    if (rawStudents.length === 0) return null;
    return analyzeCohort(rawStudents, labConfig);
  }, [rawStudents, labConfig]);

  const handleInspectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveSection('investigation');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col transition-colors duration-150">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-header)] sticky top-0 z-30 backdrop-blur-sm">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('overview');
            }}
            className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            Attendance MAX
          </a>

          <nav
            aria-label="Quick section links"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-muted)]"
          >
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'attendance', label: 'Attendance' },
                { id: 'performance-map', label: 'Constellation' },
                { id: 'lab-performance', label: 'Labs' },
                { id: 'support-radar', label: 'Support Radar' },
                { id: 'insight-studio', label: 'Insights' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                  activeSection === item.id
                    ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent-fill)]'
                    : 'hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('data-workspace')}
              className="px-4 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-fill-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Data Workspace
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-rail)]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                The hidden patterns behind student performance.
              </h1>
              <p className="mt-0.5 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                {analysis
                  ? `${analysis.studentCount} records · Theory ${analysis.overallStats.mean.toFixed(1)}% · Labs ${analysis.labOverallStats.mean.toFixed(1)}% · Theory Att ${analysis.attendanceStats.mean.toFixed(1)}% · Lab Att ${analysis.attendanceSummary.overallLabStats.mean.toFixed(1)}%`
                  : 'Initializing dataset'}
              </p>
            </div>

            <div
              role="group"
              aria-label="Theme preference"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] self-start md:self-auto shrink-0"
            >
              {THEME_OPTIONS.map(({ id, label, Icon }) => {
                const active = preference === id;
                const title =
                  id === 'system'
                    ? `Follow system appearance (currently ${resolvedTheme})`
                    : `${label} theme`;
                return (
                  <button
                    key={id}
                    type="button"
                    title={title}
                    aria-pressed={active}
                    onClick={() => setPreference(id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-editorial)] text-[var(--text-editorial)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Attendance MAX Modules"
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {NAV_SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-editorial)] text-[var(--text-editorial)] font-semibold'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8">
        {loading && (
          <div className="surface-card rounded-xl p-10 text-center text-sm text-[var(--text-muted)]">
            Loading synthetic academic cohort dataset...
          </div>
        )}

        {!loading && loadError && (
          <div className="surface-card border-[var(--coral-text)] rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-[var(--coral-text)]">
              Unable to load initial dataset: {loadError}
            </p>
            <button
              type="button"
              onClick={loadDefaultDataset}
              className="px-4 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
            >
              Retry Loading Dataset
            </button>
          </div>
        )}

        {!loading && !loadError && analysis && cleaningReport && (
          <div className="transition-opacity duration-150">
            {activeSection === 'overview' && (
              <OverviewSection
                analysis={analysis}
                thresholds={thresholds}
                onNavigate={setActiveSection}
                onSelectStudent={setSelectedStudentId}
              />
            )}
            {activeSection === 'attendance' && (
              <AttendanceSection
                analysis={analysis}
                thresholds={thresholds}
                onChangeThresholds={setThresholds}
                onInspectStudent={handleInspectStudent}
              />
            )}
            {activeSection === 'performance-map' && (
              <PerformanceMapSection
                analysis={analysis}
                thresholds={thresholds}
                selectedStudentId={selectedStudentId}
                onSelectStudent={setSelectedStudentId}
                onInspectStudent={handleInspectStudent}
              />
            )}
            {activeSection === 'trajectory' && (
              <TrajectorySection analysis={analysis} onInspectStudent={handleInspectStudent} />
            )}
            {activeSection === 'lab-performance' && (
              <LabPerformanceSection
                analysis={analysis}
                labConfig={labConfig}
                selectedStudentId={selectedStudentId}
                onChangeLabConfig={handleChangeLabConfig}
                onSelectStudent={setSelectedStudentId}
                onInspectStudent={handleInspectStudent}
              />
            )}
            {activeSection === 'investigation' && (
              <StudentInvestigationSection
                analysis={analysis}
                thresholds={thresholds}
                selectedStudentId={selectedStudentId}
                onSelectStudent={setSelectedStudentId}
              />
            )}
            {activeSection === 'math-lab' && <MathematicsLabSection analysis={analysis} />}
            {activeSection === 'support-radar' && (
              <SupportRadarSection
                analysis={analysis}
                thresholds={thresholds}
                onChangeThresholds={setThresholds}
                onInspectStudent={handleInspectStudent}
              />
            )}
            {activeSection === 'insight-studio' && (
              <InsightStudioSection analysis={analysis} thresholds={thresholds} />
            )}
            {activeSection === 'data-workspace' && (
              <DataWorkspaceSection
                rawStudents={rawStudents}
                analysis={analysis}
                cleaningReport={cleaningReport}
                datasetSourceLabel={datasetSourceLabel}
                uploadError={uploadError}
                onUploadCsvText={handleUploadCsvText}
                onResetDefault={loadDefaultDataset}
                onInspectStudent={handleInspectStudent}
              />
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-5 px-4 sm:px-8 text-xs text-[var(--text-muted)]">
        <div className="max-w-[1380px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Attendance MAX · Academic Performance Intelligence Lab (7 Theory Subjects · 3 Practical
            Labs)
          </span>
          <span>Descriptive statistical analysis only — non-diagnostic and non-predictive</span>
        </div>
      </footer>
    </div>
  );
}
