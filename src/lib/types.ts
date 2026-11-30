export const EXAMS = [
  { key: 'cie1', shortLabel: 'CIE 1', label: 'CIE 1' },
  { key: 'cie2', shortLabel: 'CIE 2', label: 'CIE 2' },
  { key: 'see', shortLabel: 'SEE', label: 'SEE (Semester End Examination)' },
] as const;

export type ExamSpec = (typeof EXAMS)[number];
export type ExamKey = ExamSpec['key'];

export const SUBJECTS = [
  {
    key: 'dsd',
    shortLabel: 'DSD',
    label: 'DSD — Digital System Design',
    colPrefix: 'dsd',
  },
  {
    key: 'dsa',
    shortLabel: 'DSA',
    label: 'DSA — Data System Analysis',
    colPrefix: 'dsa',
  },
  {
    key: 'computer_organisation',
    shortLabel: 'Computer Organisation',
    label: 'Computer Organisation',
    colPrefix: 'computer_organisation',
  },
  {
    key: 'mathematics',
    shortLabel: 'Mathematics',
    label: 'Mathematics',
    colPrefix: 'mathematics',
  },
  {
    key: 'python',
    shortLabel: 'Python',
    label: 'Python',
    colPrefix: 'python',
  },
  {
    key: 'software_engineering',
    shortLabel: 'Software Engineering',
    label: 'Software Engineering',
    colPrefix: 'software_engineering',
  },
  {
    key: 'uhv',
    shortLabel: 'UHV',
    label: 'UHV — Universal Human Values',
    colPrefix: 'uhv',
  },
] as const;

export type SubjectSpec = (typeof SUBJECTS)[number];
export type SubjectKey = SubjectSpec['key'];
export type SubjectLabel = SubjectSpec['label'];

export const LABS = [
  {
    key: 'python_lab',
    shortLabel: 'Python Lab',
    label: 'Python Lab',
    colPrefix: 'python_lab',
    pairedSubject: 'python' as SubjectKey,
  },
  {
    key: 'dsa_lab',
    shortLabel: 'DSA Lab',
    label: 'DSA Lab',
    colPrefix: 'dsa_lab',
    pairedSubject: 'dsa' as SubjectKey,
  },
  {
    key: 'dsd_lab',
    shortLabel: 'DSD Lab',
    label: 'DSD Lab',
    colPrefix: 'dsd_lab',
    pairedSubject: 'dsd' as SubjectKey,
  },
] as const;

export type LabSpec = (typeof LABS)[number];
export type LabKey = LabSpec['key'];

export const ATTENDANCE_TREND_COLUMNS = ['att_cie1', 'att_cie2', 'att_see'] as const;

export const THEORY_EXAM_COLUMNS = [
  'dsd_cie1',
  'dsd_cie2',
  'dsd_see',
  'dsa_cie1',
  'dsa_cie2',
  'dsa_see',
  'computer_organisation_cie1',
  'computer_organisation_cie2',
  'computer_organisation_see',
  'mathematics_cie1',
  'mathematics_cie2',
  'mathematics_see',
  'python_cie1',
  'python_cie2',
  'python_see',
  'software_engineering_cie1',
  'software_engineering_cie2',
  'software_engineering_see',
  'uhv_cie1',
  'uhv_cie2',
  'uhv_see',
] as const;

export const SUBJECT_ATTENDANCE_COLUMNS = [
  'dsd_attendance',
  'dsa_attendance',
  'computer_organisation_attendance',
  'mathematics_attendance',
  'python_attendance',
  'software_engineering_attendance',
  'uhv_attendance',
] as const;

export const LAB_COLUMNS = [
  'python_lab_continuous',
  'python_lab_exam',
  'dsa_lab_continuous',
  'dsa_lab_exam',
  'dsd_lab_continuous',
  'dsd_lab_exam',
] as const;

export const LAB_ATTENDANCE_COLUMNS = [
  'python_lab_attendance',
  'dsa_lab_attendance',
  'dsd_lab_attendance',
] as const;

export const NUMERIC_COLUMNS = [
  'attendance',
  ...ATTENDANCE_TREND_COLUMNS,
  ...THEORY_EXAM_COLUMNS,
  ...SUBJECT_ATTENDANCE_COLUMNS,
  ...LAB_COLUMNS,
  ...LAB_ATTENDANCE_COLUMNS,
] as const;

export const REQUIRED_COLUMNS = ['student_id', 'name', ...NUMERIC_COLUMNS] as const;

export type NumericColumn = (typeof NUMERIC_COLUMNS)[number];
export type TheoryExamColumn = (typeof THEORY_EXAM_COLUMNS)[number];
export type SubjectAttendanceColumn = (typeof SUBJECT_ATTENDANCE_COLUMNS)[number];
export type LabColumn = (typeof LAB_COLUMNS)[number];
export type LabAttendanceColumn = (typeof LAB_ATTENDANCE_COLUMNS)[number];

export const DEFAULT_THEORY_CLASSES_PER_SUBJECT = 40;
export const DEFAULT_LAB_SESSIONS_PER_COURSE = 20;

export interface LabAssessmentConfig {
  continuousLabel: string;
  continuousMax: number;
  examLabel: string;
  examMax: number;
  supportThresholdPct: number;
  labAttendanceThresholdPct: number;
  combineWithTheory: boolean;
  theoryWeightPct: number;
}

export const DEFAULT_LAB_CONFIG: LabAssessmentConfig = {
  continuousLabel: 'Continuous Lab Evaluation',
  continuousMax: 50,
  examLabel: 'Practical Examination',
  examMax: 50,
  supportThresholdPct: 50,
  labAttendanceThresholdPct: 75,
  combineWithTheory: false,
  theoryWeightPct: 80,
};

export interface StudentRaw extends Record<NumericColumn, number> {
  student_id: string;
  name: string;
  attendance: number;
}

export type PerformanceBand =
  | 'Strong performance'
  | 'Developing performance'
  | 'Academic support review';

export type TrajectoryDirection = 'Improving' | 'Steady' | 'Declining';

export interface StudentLabScore {
  continuous: number;
  exam: number;
  total: number;
  maxTotal: number;
  pct: number;
}

export interface SessionAttendanceRecord {
  pct: number;
  present: number;
  absent: number;
  total: number;
}

export interface StudentComputed extends StudentRaw {
  // Theory metrics (strictly 7 theory subjects x CIE 1, CIE 2, SEE)
  subjectAvgs: Record<SubjectKey, number>;
  cie1_avg: number;
  cie2_avg: number;
  see_avg: number;
  overall_avg: number;
  total_marks: number;
  max_total_marks: number;
  cie1_to_cie2_delta: number; // Internal progression: CIE 1 -> CIE 2
  cie2_to_see_delta: number;  // Final exam progression: CIE 2 -> SEE
  cie1_to_see_delta: number;  // Overall progression: CIE 1 -> SEE
  trajectory_delta: number;
  trajectory_label: TrajectoryDirection;
  performance_band: PerformanceBand;
  strongest_subject: SubjectKey;
  attention_subject: SubjectKey;

  // Theory attendance metrics (separate from lab attendance)
  subjectAttendance: Record<SubjectKey, SessionAttendanceRecord>;
  theory_present_count: number;
  theory_absent_count: number;
  theory_total_classes: number;
  attendance_trend_delta: number; // att_see - att_cie1

  // Separate Practical Lab marks & lab attendance
  labScores: Record<LabKey, StudentLabScore>;
  labAttendance: Record<LabKey, SessionAttendanceRecord>;
  lab_avg_pct: number;
  lab_total_marks: number;
  lab_max_total_marks: number;
  lab_attendance_avg: number;
  lab_present_count: number;
  lab_absent_count: number;
  lab_total_sessions: number;
  strongest_lab: LabKey;
  attention_lab: LabKey;
  needs_lab_support: boolean;
  low_labs: LabKey[];

  // Optional explicitly configured combined score (null unless combineWithTheory === true)
  combined_academic_avg: number | null;
}

export interface CleaningChange {
  rowNumber: number;
  studentId: string;
  field: string;
  issue: string;
  action: string;
}

export interface CleaningReport {
  valid: boolean;
  error?: string;
  totalRowsRead: number;
  validRowsOutput: number;
  duplicatesRemoved: number;
  rowsDropped: number;
  missingValuesImputed: number;
  outOfRangeClamped: number;
  changes: CleaningChange[];
  warnings: string[];
}

export interface LoadDatasetResult {
  students: StudentRaw[];
  report: CleaningReport;
}

export interface DescriptiveStats {
  label: string;
  count: number;
  mean: number;
  median: number;
  populationVariance: number;
  sampleVariance: number;
  populationStdDev: number;
  sampleStdDev: number;
  min: number;
  max: number;
}

export interface CorrelationPair {
  varA: string;
  varB: string;
  r: number;
  strength: string;
  direction: 'positive' | 'negative' | 'negligible';
  interpretation: string;
}

export interface CorrelationMatrix {
  labels: string[];
  keys: string[];
  matrix: number[][];
  keyPairs: CorrelationPair[];
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  equation: string;
  observations: Array<{
    student_id: string;
    name: string;
    x: number;
    y: number;
    yHat: number;
    residual: number;
  }>;
  linePoints: Array<{ x: number; y: number }>;
  interpretation: string;
}

export interface TrajectorySummary {
  cie1Mean: number;
  cie2Mean: number;
  seeMean: number;
  deltaCie1Cie2: number;
  deltaCie2See: number;
  deltaCie1See: number;
  trendSlope: number;
  direction: TrajectoryDirection;
  subjectMeansByExam: Record<SubjectKey, [number, number, number]>;
  subjectProgressionDeltas: Record<
    SubjectKey,
    { cie1ToCie2: number; cie2ToSee: number; cie1ToSee: number }
  >;
  cohortCounts: {
    improving: number;
    steady: number;
    declining: number;
    internalImproving: number;
    internalDeclining: number;
    finalImproving: number;
    finalDeclining: number;
  };
  interpretation: string;
}

export interface AttendanceSummary {
  overallTheoryStats: DescriptiveStats;
  overallLabStats: DescriptiveStats;
  subjectStats: Record<SubjectKey, DescriptiveStats>;
  labStats: Record<LabKey, DescriptiveStats>;
  cohortTheoryCounts: { present: number; absent: number; total: number };
  cohortLabCounts: { present: number; absent: number; total: number };
  trendMeans: {
    cie1: number;
    cie2: number;
    see: number;
    delta12: number;
    delta23: number;
    delta13: number;
  };
}

export interface CohortAnalysis {
  studentCount: number;
  students: StudentComputed[];
  overallStats: DescriptiveStats;
  attendanceStats: DescriptiveStats;
  attendanceSummary: AttendanceSummary;
  subjectStats: Record<SubjectKey, DescriptiveStats>;
  examStats: {
    cie1: DescriptiveStats;
    cie2: DescriptiveStats;
    see: DescriptiveStats;
  };
  correlations: CorrelationMatrix;
  regression: LinearRegressionResult;
  trajectory: TrajectorySummary;

  // Practical Labs (separated from theory)
  labConfig: LabAssessmentConfig;
  labOverallStats: DescriptiveStats;
  labStats: Record<LabKey, DescriptiveStats>;
  labComponentStats: Record<
    LabKey,
    {
      continuous: DescriptiveStats;
      exam: DescriptiveStats;
    }
  >;
  labCorrelations: CorrelationPair[];
}

export type SupportPriority =
  | 'Higher priority for review'
  | 'Academic review'
  | 'Attendance support'
  | 'Declining performance'
  | 'Practical lab support'
  | 'On track';

export interface SupportThresholds {
  marksThreshold: number;
  attendanceThreshold: number;
  declineThreshold?: number;
}

export interface SupportAssessment {
  student: StudentComputed;
  priority: SupportPriority;
  flagged: boolean;
  academicConcern: boolean;
  attendanceConcern: boolean;
  decliningConcern: boolean;
  labSupportNeeded: boolean;
  lowTheorySubjects: SubjectKey[];
  reasons: string[];
  suggestions: string[];
}

export interface PracticalSupportItem {
  student: StudentComputed;
  lowestLab: LabKey;
  lowLabs: LabKey[];
  lowLabAttendance: LabKey[];
  reasons: string[];
  suggestion: string;
}

export interface InsightReport {
  source: 'gemini' | 'local_fallback';
  generatedAt: string;
  modelName?: string;
  notice?: string;
  classOverview: string;
  performancePatterns: string;
  subjectAnalysis: string;
  labPerformanceAnalysis: string;
  attendancePatterns: string;
  assessmentTrajectory: string;
  academicSupportObservations: string;
  recommendations: string[];
  suggestedInterventions: string[];
}
