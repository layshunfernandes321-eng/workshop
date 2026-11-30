import { normalizeLabConfig } from './dataLoader';
import {
  AttendanceSummary,
  CohortAnalysis,
  CorrelationMatrix,
  CorrelationPair,
  DEFAULT_LAB_CONFIG,
  DEFAULT_LAB_SESSIONS_PER_COURSE,
  DEFAULT_THEORY_CLASSES_PER_SUBJECT,
  DescriptiveStats,
  LABS,
  LabAssessmentConfig,
  LabAttendanceColumn,
  LabColumn,
  LabKey,
  LinearRegressionResult,
  PerformanceBand,
  SessionAttendanceRecord,
  StudentComputed,
  StudentLabScore,
  StudentRaw,
  SUBJECTS,
  SubjectAttendanceColumn,
  SubjectKey,
  TheoryExamColumn,
  TrajectoryDirection,
  TrajectorySummary,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function getSubjectLabel(key: SubjectKey): string {
  return SUBJECTS.find((s) => s.key === key)?.label ?? key;
}

export function getSubjectShortLabel(key: SubjectKey): string {
  return SUBJECTS.find((s) => s.key === key)?.shortLabel ?? key;
}

export function getLabLabel(key: LabKey): string {
  return LABS.find((l) => l.key === key)?.label ?? key;
}

export function getSubjectExamCols(
  key: SubjectKey,
): [TheoryExamColumn, TheoryExamColumn, TheoryExamColumn] {
  const spec = SUBJECTS.find((s) => s.key === key)!;
  return [
    `${spec.colPrefix}_cie1` as TheoryExamColumn,
    `${spec.colPrefix}_cie2` as TheoryExamColumn,
    `${spec.colPrefix}_see` as TheoryExamColumn,
  ];
}

export function getSubjectAttendanceCol(key: SubjectKey): SubjectAttendanceColumn {
  const spec = SUBJECTS.find((s) => s.key === key)!;
  return `${spec.colPrefix}_attendance` as SubjectAttendanceColumn;
}

export function getLabComponentCols(key: LabKey): [LabColumn, LabColumn] {
  const spec = LABS.find((l) => l.key === key)!;
  return [
    `${spec.colPrefix}_continuous` as LabColumn,
    `${spec.colPrefix}_exam` as LabColumn,
  ];
}

export function getLabAttendanceCol(key: LabKey): LabAttendanceColumn {
  const spec = LABS.find((l) => l.key === key)!;
  return `${spec.colPrefix}_attendance` as LabAttendanceColumn;
}

export function computeMean(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

export function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function computePopulationVariance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = computeMean(values);
  const sqDiffSum = values.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  return sqDiffSum / values.length;
}

export function computeSampleVariance(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = computeMean(values);
  const sqDiffSum = values.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  return sqDiffSum / (values.length - 1);
}

export function computeDescriptiveStats(label: string, values: number[]): DescriptiveStats {
  if (values.length === 0) {
    return {
      label,
      count: 0,
      mean: 0,
      median: 0,
      populationVariance: 0,
      sampleVariance: 0,
      populationStdDev: 0,
      sampleStdDev: 0,
      min: 0,
      max: 0,
    };
  }
  const mean = computeMean(values);
  const median = computeMedian(values);
  const popVar = computePopulationVariance(values);
  const sampVar = computeSampleVariance(values);
  return {
    label,
    count: values.length,
    mean: round2(mean),
    median: round2(median),
    populationVariance: round2(popVar),
    sampleVariance: round2(sampVar),
    populationStdDev: round2(Math.sqrt(popVar)),
    sampleStdDev: round2(Math.sqrt(sampVar)),
    min: round2(Math.min(...values)),
    max: round2(Math.max(...values)),
  };
}

export function computePearsonCorrelation(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length < 2) return 0;
  const meanX = computeMean(x);
  const meanY = computeMean(y);

  let numerator = 0;
  let sumSqX = 0;
  let sumSqY = 0;

  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    numerator += dx * dy;
    sumSqX += dx * dx;
    sumSqY += dy * dy;
  }

  const denom = Math.sqrt(sumSqX * sumSqY);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, numerator / denom));
}

function classifyCorrelation(r: number): {
  strength: string;
  direction: 'positive' | 'negative' | 'negligible';
} {
  const absR = Math.abs(r);
  if (absR < 0.15) return { strength: 'negligible', direction: 'negligible' };
  const direction = r >= 0 ? 'positive' : 'negative';
  if (absR >= 0.7) return { strength: 'strong', direction };
  if (absR >= 0.4) return { strength: 'moderate', direction };
  return { strength: 'weak', direction };
}

function buildCorrelationInterpretation(varA: string, varB: string, r: number): string {
  const { strength, direction } = classifyCorrelation(r);
  if (direction === 'negligible') {
    return `${varA} and ${varB} exhibit virtually no linear association (r = ${r.toFixed(3)}).`;
  }
  const relationPhrase =
    direction === 'positive'
      ? `higher ${varA} tends to coincide with higher ${varB}`
      : `higher ${varA} tends to coincide with lower ${varB}`;
  return `There is a ${strength} ${direction} linear correlation (r = ${r.toFixed(3)}) between ${varA} and ${varB}: ${relationPhrase}. This reflects statistical co-movement, not causation.`;
}

function buildSessionRecord(pctRaw: number, totalSessions: number): SessionAttendanceRecord {
  const pct = Math.max(0, Math.min(100, pctRaw));
  const present = Math.max(0, Math.min(totalSessions, Math.round((pct / 100) * totalSessions)));
  return {
    pct: round2(pct),
    present,
    absent: totalSessions - present,
    total: totalSessions,
  };
}

export function computeStudentDerived(
  raw: StudentRaw,
  labConfigInput: Partial<LabAssessmentConfig> = DEFAULT_LAB_CONFIG,
): StudentComputed {
  const labConfig = normalizeLabConfig(labConfigInput);

  // 1. Strict 7-Subject Theory Marks & Subject Attendance (separated from labs)
  const subjectAvgs = {} as Record<SubjectKey, number>;
  const subjectAttendance = {} as Record<SubjectKey, SessionAttendanceRecord>;
  let cie1Sum = 0;
  let cie2Sum = 0;
  let seeSum = 0;
  let totalMarks = 0;
  let theoryPresentCount = 0;
  let theoryAbsentCount = 0;

  for (const subj of SUBJECTS) {
    const [c1, c2, seeCol] = getSubjectExamCols(subj.key);
    const m1 = Math.max(0, Math.min(100, raw[c1]));
    const m2 = Math.max(0, Math.min(100, raw[c2]));
    const mSee = Math.max(0, Math.min(100, raw[seeCol]));
    const subjTotal = m1 + m2 + mSee;
    subjectAvgs[subj.key] = round2(subjTotal / 3);
    cie1Sum += m1;
    cie2Sum += m2;
    seeSum += mSee;
    totalMarks += subjTotal;

    const attCol = getSubjectAttendanceCol(subj.key);
    const attRec = buildSessionRecord(raw[attCol], DEFAULT_THEORY_CLASSES_PER_SUBJECT);
    subjectAttendance[subj.key] = attRec;
    theoryPresentCount += attRec.present;
    theoryAbsentCount += attRec.absent;
  }

  const numSubjects = SUBJECTS.length; // 7
  const cie1Avg = cie1Sum / numSubjects;
  const cie2Avg = cie2Sum / numSubjects;
  const seeAvg = seeSum / numSubjects;

  const overallAvg =
    SUBJECTS.reduce((acc, s) => {
      const [c1, c2, seeCol] = getSubjectExamCols(s.key);
      return acc + (raw[c1] + raw[c2] + raw[seeCol]) / 3;
    }, 0) / numSubjects;

  const cie1ToCie2 = cie2Avg - cie1Avg;
  const cie2ToSee = seeAvg - cie2Avg;
  const cie1ToSee = seeAvg - cie1Avg;

  let trajectoryLabel: TrajectoryDirection = 'Steady';
  if (cie1ToSee >= 3.0) trajectoryLabel = 'Improving';
  else if (cie1ToSee <= -3.0) trajectoryLabel = 'Declining';

  let performanceBand: PerformanceBand = 'Developing performance';
  if (overallAvg >= 75) performanceBand = 'Strong performance';
  else if (overallAvg < 40 || raw.attendance < 75) performanceBand = 'Academic support review';

  const rankedTheory = [...SUBJECTS]
    .map((s) => ({ key: s.key, avg: subjectAvgs[s.key] }))
    .sort((a, b) => b.avg - a.avg);

  // 2. Separate 3-Lab Practical Marks & Lab Attendance
  const labScores = {} as Record<LabKey, StudentLabScore>;
  const labAttendance = {} as Record<LabKey, SessionAttendanceRecord>;
  const singleLabMax = labConfig.continuousMax + labConfig.examMax;
  let labTotalSum = 0;
  let labPctSum = 0;
  let labAttPctSum = 0;
  let labPresentCount = 0;
  let labAbsentCount = 0;
  const lowLabs: LabKey[] = [];

  for (const lab of LABS) {
    const [contCol, examCol] = getLabComponentCols(lab.key);
    const continuous = Math.max(0, Math.min(labConfig.continuousMax, raw[contCol]));
    const exam = Math.max(0, Math.min(labConfig.examMax, raw[examCol]));
    const total = continuous + exam;
    const pct = (total / singleLabMax) * 100;

    labScores[lab.key] = {
      continuous: round2(continuous),
      exam: round2(exam),
      total: round2(total),
      maxTotal: singleLabMax,
      pct: round2(pct),
    };

    const labAttCol = getLabAttendanceCol(lab.key);
    const labAttRec = buildSessionRecord(raw[labAttCol], DEFAULT_LAB_SESSIONS_PER_COURSE);
    labAttendance[lab.key] = labAttRec;
    labAttPctSum += labAttRec.pct;
    labPresentCount += labAttRec.present;
    labAbsentCount += labAttRec.absent;

    labTotalSum += total;
    labPctSum += pct;
    if (pct < labConfig.supportThresholdPct || labAttRec.pct < labConfig.labAttendanceThresholdPct) {
      lowLabs.push(lab.key);
    }
  }

  const labAvgPct = labPctSum / LABS.length;
  const labAttAvg = labAttPctSum / LABS.length;
  const rankedLabs = [...LABS]
    .map((l) => ({ key: l.key, pct: labScores[l.key].pct }))
    .sort((a, b) => b.pct - a.pct);

  const needsLabSupport =
    labAvgPct < labConfig.supportThresholdPct ||
    labAttAvg < labConfig.labAttendanceThresholdPct ||
    lowLabs.length > 0;

  const combinedAcademicAvg = labConfig.combineWithTheory
    ? round2(
        (overallAvg * labConfig.theoryWeightPct +
          labAvgPct * (100 - labConfig.theoryWeightPct)) /
          100,
      )
    : null;

  return {
    ...raw,
    subjectAvgs,
    cie1_avg: round2(cie1Avg),
    cie2_avg: round2(cie2Avg),
    see_avg: round2(seeAvg),
    overall_avg: round2(overallAvg),
    total_marks: round2(totalMarks),
    max_total_marks: numSubjects * 3 * 100,
    cie1_to_cie2_delta: round2(cie1ToCie2),
    cie2_to_see_delta: round2(cie2ToSee),
    cie1_to_see_delta: round2(cie1ToSee),
    trajectory_delta: round2(cie1ToSee),
    trajectory_label: trajectoryLabel,
    performance_band: performanceBand,
    strongest_subject: rankedTheory[0].key,
    attention_subject: rankedTheory[rankedTheory.length - 1].key,
    subjectAttendance,
    theory_present_count: theoryPresentCount,
    theory_absent_count: theoryAbsentCount,
    theory_total_classes: numSubjects * DEFAULT_THEORY_CLASSES_PER_SUBJECT,
    attendance_trend_delta: round2(raw.att_see - raw.att_cie1),
    labScores,
    labAttendance,
    lab_avg_pct: round2(labAvgPct),
    lab_total_marks: round2(labTotalSum),
    lab_max_total_marks: singleLabMax * LABS.length,
    lab_attendance_avg: round2(labAttAvg),
    lab_present_count: labPresentCount,
    lab_absent_count: labAbsentCount,
    lab_total_sessions: LABS.length * DEFAULT_LAB_SESSIONS_PER_COURSE,
    strongest_lab: rankedLabs[0].key,
    attention_lab: rankedLabs[rankedLabs.length - 1].key,
    needs_lab_support: needsLabSupport,
    low_labs: lowLabs,
    combined_academic_avg: combinedAcademicAvg,
  };
}

export function computeLinearRegression(students: StudentComputed[]): LinearRegressionResult {
  if (students.length === 0) {
    return {
      slope: 0,
      intercept: 0,
      rSquared: 0,
      equation: 'y = 0.00x + 0.00',
      observations: [],
      linePoints: [],
      interpretation: 'Insufficient observations to fit a regression line.',
    };
  }

  const xVals = students.map((s) => s.attendance);
  const yVals = students.map((s) => s.overall_avg);

  const meanX = computeMean(xVals);
  const meanY = computeMean(yVals);

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < students.length; i++) {
    const dx = xVals[i] - meanX;
    const dy = yVals[i] - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
  }

  const slope = sxx === 0 ? 0 : sxy / sxx;
  const intercept = meanY - slope * meanX;

  let ssTot = 0;
  let ssRes = 0;
  const observations = students.map((s) => {
    const yHat = slope * s.attendance + intercept;
    const residual = s.overall_avg - yHat;
    ssTot += (s.overall_avg - meanY) ** 2;
    ssRes += residual ** 2;
    return {
      student_id: s.student_id,
      name: s.name,
      x: round2(s.attendance),
      y: round2(s.overall_avg),
      yHat: round2(yHat),
      residual: round2(residual),
    };
  });

  const rSquared = ssTot === 0 ? 0 : Math.max(0, Math.min(1, 1 - ssRes / ssTot));

  const minX = Math.min(...xVals);
  const maxX = Math.max(...xVals);
  const linePoints =
    minX === maxX
      ? [{ x: round2(minX), y: round2(slope * minX + intercept) }]
      : [
          { x: round2(minX), y: round2(slope * minX + intercept) },
          { x: round2(maxX), y: round2(slope * maxX + intercept) },
        ];

  const sign = intercept >= 0 ? '+' : '-';
  const equation = `y = ${slope.toFixed(3)}x ${sign} ${Math.abs(intercept).toFixed(2)}`;

  const rSqPct = (rSquared * 100).toFixed(1);
  const interpretation =
    `Across this cohort, the fitted descriptive line (${equation}) associates each +1 percentage point in theory attendance with a ${slope >= 0 ? '+' : ''}${slope.toFixed(2)} point difference in overall theory average marks (CIE 1, CIE 2, SEE across all 7 subjects). Theory attendance accounts for ${rSqPct}% of the observed variance in theory marks (R² = ${rSquared.toFixed(3)}). This regression summarizes an empirical linear pattern in the dataset and does not prove causation.`;

  return {
    slope: round4(slope),
    intercept: round4(intercept),
    rSquared: round4(rSquared),
    equation,
    observations,
    linePoints,
    interpretation,
  };
}

export function computeCorrelationMatrix(students: StudentComputed[]): CorrelationMatrix {
  const specs = [
    { key: 'attendance', label: 'Attendance', values: students.map((s) => s.attendance) },
    { key: 'overall_avg', label: 'Overall Theory', values: students.map((s) => s.overall_avg) },
    ...SUBJECTS.map((subj) => ({
      key: subj.key,
      label: subj.shortLabel,
      fullLabel: subj.label,
      values: students.map((s) => s.subjectAvgs[subj.key]),
    })),
  ];

  const matrix: number[][] = specs.map((row) =>
    specs.map((col) => round4(computePearsonCorrelation(row.values, col.values))),
  );

  const subjectPairs: Array<{ i: number; j: number; absR: number }> = [];
  for (let i = 2; i < specs.length; i++) {
    for (let j = i + 1; j < specs.length; j++) {
      subjectPairs.push({ i, j, absR: Math.abs(matrix[i][j]) });
    }
  }
  subjectPairs.sort((a, b) => b.absR - a.absR);

  const selectedIndices: Array<[number, number]> = [
    [0, 1],
    ...subjectPairs.slice(0, 4).map((p) => [p.i, p.j] as [number, number]),
  ];

  const keyPairs: CorrelationPair[] = selectedIndices.map(([i, j]) => {
    const r = matrix[i][j];
    const { strength, direction } = classifyCorrelation(r);
    const labelA = 'fullLabel' in specs[i] && specs[i].fullLabel ? specs[i].fullLabel : specs[i].label;
    const labelB = 'fullLabel' in specs[j] && specs[j].fullLabel ? specs[j].fullLabel : specs[j].label;
    return {
      varA: labelA,
      varB: labelB,
      r: round4(r),
      strength,
      direction,
      interpretation: buildCorrelationInterpretation(labelA, labelB, r),
    };
  });

  return {
    labels: specs.map((s) => s.label),
    keys: specs.map((s) => s.key),
    matrix,
    keyPairs,
  };
}

export function computeLabCorrelations(students: StudentComputed[]): CorrelationPair[] {
  const specs: Array<{ label: string; values: number[] }> = [
    ...LABS.map((lab) => ({
      label: lab.label,
      values: students.map((s) => s.labScores[lab.key].pct),
    })),
  ];

  const pairs: Array<[number, number]> = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];

  const interLabPairs: CorrelationPair[] = pairs.map(([i, j]) => {
    const r = round4(computePearsonCorrelation(specs[i].values, specs[j].values));
    const { strength, direction } = classifyCorrelation(r);
    return {
      varA: specs[i].label,
      varB: specs[j].label,
      r,
      strength,
      direction,
      interpretation: buildCorrelationInterpretation(specs[i].label, specs[j].label, r),
    };
  });

  const theoryLabPairs: CorrelationPair[] = LABS.map((lab) => {
    const labVals = students.map((s) => s.labScores[lab.key].pct);
    const theoryLabel = getSubjectLabel(lab.pairedSubject);
    const theoryVals = students.map((s) => s.subjectAvgs[lab.pairedSubject]);
    const r = round4(computePearsonCorrelation(labVals, theoryVals));
    const { strength, direction } = classifyCorrelation(r);
    return {
      varA: lab.label,
      varB: `${theoryLabel} (Theory)`,
      r,
      strength,
      direction,
      interpretation: buildCorrelationInterpretation(lab.label, `${theoryLabel} (Theory)`, r),
    };
  });

  return [...interLabPairs, ...theoryLabPairs];
}

export function computeTrajectory(students: StudentComputed[]): TrajectorySummary {
  const cie1Mean = round2(computeMean(students.map((s) => s.cie1_avg)));
  const cie2Mean = round2(computeMean(students.map((s) => s.cie2_avg)));
  const seeMean = round2(computeMean(students.map((s) => s.see_avg)));

  const deltaCie1Cie2 = round2(cie2Mean - cie1Mean);
  const deltaCie2See = round2(seeMean - cie2Mean);
  const deltaCie1See = round2(seeMean - cie1Mean);

  const trendSlope = round4((seeMean - cie1Mean) / 2);

  let direction: TrajectoryDirection = 'Steady';
  if (deltaCie1See >= 1.5) direction = 'Improving';
  else if (deltaCie1See <= -1.5) direction = 'Declining';

  const improving = students.filter((s) => s.trajectory_label === 'Improving').length;
  const steady = students.filter((s) => s.trajectory_label === 'Steady').length;
  const declining = students.filter((s) => s.trajectory_label === 'Declining').length;

  const internalImproving = students.filter((s) => s.cie1_to_cie2_delta >= 3.0).length;
  const internalDeclining = students.filter((s) => s.cie1_to_cie2_delta <= -3.0).length;
  const finalImproving = students.filter((s) => s.cie2_to_see_delta >= 3.0).length;
  const finalDeclining = students.filter((s) => s.cie2_to_see_delta <= -3.0).length;

  const subjectMeansByExam = {} as Record<SubjectKey, [number, number, number]>;
  const subjectProgressionDeltas = {} as Record<
    SubjectKey,
    { cie1ToCie2: number; cie2ToSee: number; cie1ToSee: number }
  >;

  for (const subj of SUBJECTS) {
    const [c1, c2, seeCol] = getSubjectExamCols(subj.key);
    const m1 = round2(computeMean(students.map((s) => s[c1])));
    const m2 = round2(computeMean(students.map((s) => s[c2])));
    const mSee = round2(computeMean(students.map((s) => s[seeCol])));
    subjectMeansByExam[subj.key] = [m1, m2, mSee];
    subjectProgressionDeltas[subj.key] = {
      cie1ToCie2: round2(m2 - m1),
      cie2ToSee: round2(mSee - m2),
      cie1ToSee: round2(mSee - m1),
    };
  }

  const interpretation =
    `Across all 7 theory subjects, cohort means moved from ${cie1Mean.toFixed(1)}% in CIE 1 to ${cie2Mean.toFixed(1)}% in CIE 2 (internal shift ${deltaCie1Cie2 >= 0 ? '+' : ''}${deltaCie1Cie2.toFixed(1)} pts) and ${seeMean.toFixed(1)}% in SEE (final exam shift ${deltaCie2See >= 0 ? '+' : ''}${deltaCie2See.toFixed(1)} pts), representing an overall CIE 1 → SEE progression of ${deltaCie1See >= 0 ? '+' : ''}${deltaCie1See.toFixed(1)} pts. Individually, ${improving} learners improved by ≥ 3.0 pts overall while ${declining} declined by ≥ 3.0 pts. These descriptive score changes summarize observed exam outcomes and do not prove causal reasons or forecast future grades.`;

  return {
    cie1Mean,
    cie2Mean,
    seeMean,
    deltaCie1Cie2,
    deltaCie2See,
    deltaCie1See,
    trendSlope,
    direction,
    subjectMeansByExam,
    subjectProgressionDeltas,
    cohortCounts: {
      improving,
      steady,
      declining,
      internalImproving,
      internalDeclining,
      finalImproving,
      finalDeclining,
    },
    interpretation,
  };
}

export function computeAttendanceSummary(students: StudentComputed[]): AttendanceSummary {
  const subjectStats = {} as Record<SubjectKey, DescriptiveStats>;
  for (const subj of SUBJECTS) {
    subjectStats[subj.key] = computeDescriptiveStats(
      `${subj.label} Attendance`,
      students.map((s) => s.subjectAttendance[subj.key].pct),
    );
  }

  const labStats = {} as Record<LabKey, DescriptiveStats>;
  for (const lab of LABS) {
    labStats[lab.key] = computeDescriptiveStats(
      `${lab.label} Attendance`,
      students.map((s) => s.labAttendance[lab.key].pct),
    );
  }

  const theoryPresent = students.reduce((acc, s) => acc + s.theory_present_count, 0);
  const theoryAbsent = students.reduce((acc, s) => acc + s.theory_absent_count, 0);
  const theoryTotal = students.reduce((acc, s) => acc + s.theory_total_classes, 0);

  const labPresent = students.reduce((acc, s) => acc + s.lab_present_count, 0);
  const labAbsent = students.reduce((acc, s) => acc + s.lab_absent_count, 0);
  const labTotal = students.reduce((acc, s) => acc + s.lab_total_sessions, 0);

  const cie1 = round2(computeMean(students.map((s) => s.att_cie1)));
  const cie2 = round2(computeMean(students.map((s) => s.att_cie2)));
  const see = round2(computeMean(students.map((s) => s.att_see)));

  return {
    overallTheoryStats: computeDescriptiveStats(
      'Theory Attendance (%)',
      students.map((s) => s.attendance),
    ),
    overallLabStats: computeDescriptiveStats(
      'Practical Lab Attendance (%)',
      students.map((s) => s.lab_attendance_avg),
    ),
    subjectStats,
    labStats,
    cohortTheoryCounts: { present: theoryPresent, absent: theoryAbsent, total: theoryTotal },
    cohortLabCounts: { present: labPresent, absent: labAbsent, total: labTotal },
    trendMeans: {
      cie1,
      cie2,
      see,
      delta12: round2(cie2 - cie1),
      delta23: round2(see - cie2),
      delta13: round2(see - cie1),
    },
  };
}

export function analyzeCohort(
  rawStudents: StudentRaw[],
  labConfigInput: Partial<LabAssessmentConfig> = DEFAULT_LAB_CONFIG,
): CohortAnalysis {
  const labConfig = normalizeLabConfig(labConfigInput);
  const students = rawStudents.map((s) => computeStudentDerived(s, labConfig));

  const subjectStats = {} as Record<SubjectKey, DescriptiveStats>;
  for (const subj of SUBJECTS) {
    subjectStats[subj.key] = computeDescriptiveStats(
      subj.label,
      students.map((s) => s.subjectAvgs[subj.key]),
    );
  }

  const labStats = {} as Record<LabKey, DescriptiveStats>;
  const labComponentStats = {} as Record<
    LabKey,
    { continuous: DescriptiveStats; exam: DescriptiveStats }
  >;

  for (const lab of LABS) {
    labStats[lab.key] = computeDescriptiveStats(
      lab.label,
      students.map((s) => s.labScores[lab.key].pct),
    );
    labComponentStats[lab.key] = {
      continuous: computeDescriptiveStats(
        `${lab.label} — ${labConfig.continuousLabel}`,
        students.map((s) => s.labScores[lab.key].continuous),
      ),
      exam: computeDescriptiveStats(
        `${lab.label} — ${labConfig.examLabel}`,
        students.map((s) => s.labScores[lab.key].exam),
      ),
    };
  }

  const attendanceSummary = computeAttendanceSummary(students);

  return {
    studentCount: students.length,
    students,
    overallStats: computeDescriptiveStats(
      'Overall Theory Marks (7 Subjects)',
      students.map((s) => s.overall_avg),
    ),
    attendanceStats: attendanceSummary.overallTheoryStats,
    attendanceSummary,
    subjectStats,
    examStats: {
      cie1: computeDescriptiveStats(
        'CIE 1',
        students.map((s) => s.cie1_avg),
      ),
      cie2: computeDescriptiveStats(
        'CIE 2',
        students.map((s) => s.cie2_avg),
      ),
      see: computeDescriptiveStats(
        'SEE',
        students.map((s) => s.see_avg),
      ),
    },
    correlations: computeCorrelationMatrix(students),
    regression: computeLinearRegression(students),
    trajectory: computeTrajectory(students),
    labConfig,
    labOverallStats: computeDescriptiveStats(
      'Practical Lab Overall (%)',
      students.map((s) => s.lab_avg_pct),
    ),
    labStats,
    labComponentStats,
    labCorrelations: computeLabCorrelations(students),
  };
}
