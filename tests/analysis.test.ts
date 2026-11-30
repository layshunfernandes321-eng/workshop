import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeCohort,
  computeLinearRegression,
  computeMean,
  computeMedian,
  computePearsonCorrelation,
  computePopulationVariance,
  computeSampleVariance,
  computeStudentDerived,
} from '../src/lib/analysis.ts';
import {
  DEFAULT_LAB_CONFIG,
  LABS,
  LabKey,
  StudentRaw,
  SUBJECTS,
  SubjectKey,
} from '../src/lib/types.ts';

type SubjectTriplets = Partial<Record<SubjectKey, [number, number, number]>>;
type LabPairs = Partial<Record<LabKey, [number, number]>>;

function makeStudent(
  id: string,
  attendance: number,
  triplets: SubjectTriplets,
  fallback: [number, number, number] = [60, 60, 60],
  labPairs: LabPairs = {},
  labFallback: [number, number] = [40, 40],
  options: {
    attTrend?: [number, number, number];
    subjectAtt?: Partial<Record<SubjectKey, number>>;
    labAtt?: Partial<Record<LabKey, number>>;
    labAttFallback?: number;
  } = {},
): StudentRaw {
  const [a1, a2, a3] = options.attTrend ?? [attendance, attendance, attendance];
  const row: Record<string, string | number> = {
    student_id: id,
    name: `Student ${id}`,
    attendance,
    att_cie1: a1,
    att_cie2: a2,
    att_see: a3,
  };
  for (const subj of SUBJECTS) {
    const vals = triplets[subj.key] ?? fallback;
    row[`${subj.colPrefix}_cie1`] = vals[0];
    row[`${subj.colPrefix}_cie2`] = vals[1];
    row[`${subj.colPrefix}_see`] = vals[2];
    row[`${subj.colPrefix}_attendance`] = options.subjectAtt?.[subj.key] ?? attendance;
  }
  for (const lab of LABS) {
    const vals = labPairs[lab.key] ?? labFallback;
    row[`${lab.colPrefix}_continuous`] = vals[0];
    row[`${lab.colPrefix}_exam`] = vals[1];
    row[`${lab.colPrefix}_attendance`] = options.labAtt?.[lab.key] ?? options.labAttFallback ?? 85;
  }
  return row as unknown as StudentRaw;
}

test('computeMean and computeMedian handle odd and even arrays accurately', () => {
  assert.equal(computeMean([10, 20, 30, 40]), 25);
  assert.equal(computeMedian([40, 10, 30]), 30);
  assert.equal(computeMedian([40, 10, 30, 20]), 25);
  assert.equal(computeMean([]), 0);
});

test('computePopulationVariance vs computeSampleVariance', () => {
  const vals = [2, 4, 4, 4, 5, 5, 7, 9];
  assert.equal(computePopulationVariance(vals), 4);
  assert.ok(Math.abs(computeSampleVariance(vals) - 32 / 7) < 1e-9);
});

test('computePearsonCorrelation returns +1, -1, and 0 for exact linear cases', () => {
  assert.ok(Math.abs(computePearsonCorrelation([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-9);
  assert.ok(Math.abs(computePearsonCorrelation([1, 2, 3, 4], [8, 6, 4, 2]) + 1) < 1e-9);
  assert.equal(computePearsonCorrelation([5, 5, 5], [1, 2, 3]), 0);
});

test('computeLinearRegression fits exact line y = 0.8x + 10 using theory marks independent of labs', () => {
  const raw = [
    makeStudent('S1', 50, {}, [50, 50, 50], {}, [5, 5]),
    makeStudent('S2', 75, {}, [70, 70, 70], {}, [50, 50]),
    makeStudent('S3', 100, {}, [90, 90, 90], {}, [10, 10]),
  ];
  const computed = raw.map((s) => computeStudentDerived(s, DEFAULT_LAB_CONFIG));
  assert.equal(computed[0].overall_avg, 50);
  assert.equal(computed[0].lab_avg_pct, 10);
  assert.equal(computed[0].combined_academic_avg, null);

  const reg = computeLinearRegression(computed);
  assert.ok(Math.abs(reg.slope - 0.8) < 1e-4);
  assert.ok(Math.abs(reg.intercept - 10) < 1e-4);
  assert.ok(Math.abs(reg.rSquared - 1) < 1e-4);
});

test('analyzeCohort computes CIE 1 -> CIE 2 -> SEE progression, 7 subjects, 3 separate labs, and subject/lab attendance counts', () => {
  const raw = [
    makeStudent(
      'S1',
      80,
      {
        dsd: [40, 50, 60], // avg 50
        dsa: [50, 60, 70], // avg 60
        computer_organisation: [60, 70, 80], // avg 70
        mathematics: [50, 60, 70], // avg 60
        python: [60, 70, 80], // avg 70
        software_engineering: [40, 50, 60], // avg 50
        uhv: [50, 60, 70], // avg 60
      },
      [60, 60, 60],
      {
        python_lab: [45, 45], // 90%
        dsa_lab: [40, 35], // 75%
        dsd_lab: [30, 30], // 60%
      },
      [40, 40],
      {
        attTrend: [76, 80, 84],
        labAtt: { python_lab: 95, dsa_lab: 80, dsd_lab: 65 },
      },
    ),
    makeStudent('S2', 90, {}, [70, 75, 80], {}, [20, 20], {
      attTrend: [90, 90, 90],
      labAttFallback: 90,
    }), // 40% lab avg
  ];

  const cohort = analyzeCohort(raw);
  assert.equal(cohort.studentCount, 2);
  // Theory verification
  assert.equal(cohort.students[0].cie1_avg, 50);
  assert.equal(cohort.students[0].cie2_avg, 60);
  assert.equal(cohort.students[0].see_avg, 70);
  assert.equal(cohort.students[0].cie1_to_cie2_delta, 10);
  assert.equal(cohort.students[0].cie2_to_see_delta, 10);
  assert.equal(cohort.students[0].cie1_to_see_delta, 20);
  assert.equal(cohort.students[0].total_marks, 1260);
  assert.equal(cohort.students[0].overall_avg, 60);
  assert.equal(cohort.trajectory.cie1Mean, 60);
  assert.equal(cohort.trajectory.cie2Mean, 67.5);
  assert.equal(cohort.trajectory.seeMean, 75);
  assert.equal(cohort.trajectory.deltaCie1Cie2, 7.5);
  assert.equal(cohort.trajectory.deltaCie2See, 7.5);
  assert.equal(cohort.trajectory.deltaCie1See, 15);
  assert.equal(cohort.trajectory.direction, 'Improving');

  // Attendance verification (theory vs lab kept strictly separate)
  assert.equal(cohort.students[0].theory_present_count, 224); // 7 * (0.80 * 40 = 32)
  assert.equal(cohort.students[0].theory_absent_count, 56);
  assert.equal(cohort.students[0].theory_total_classes, 280);
  assert.equal(cohort.students[0].attendance_trend_delta, 8);
  assert.equal(cohort.students[0].lab_attendance_avg, 80); // (95+80+65)/3
  assert.equal(cohort.students[0].lab_present_count, 48); // 19 + 16 + 13
  assert.equal(cohort.students[0].lab_absent_count, 12);
  assert.equal(cohort.students[0].lab_total_sessions, 60);
  assert.equal(cohort.attendanceSummary.overallTheoryStats.mean, 85);
  assert.equal(cohort.attendanceSummary.overallLabStats.mean, 85);
  assert.equal(cohort.attendanceSummary.trendMeans.delta13, 4);

  // Lab marks verification (strictly separate from theory)
  assert.equal(cohort.students[0].labScores.python_lab.pct, 90);
  assert.equal(cohort.students[0].labScores.dsa_lab.pct, 75);
  assert.equal(cohort.students[0].labScores.dsd_lab.pct, 60);
  assert.equal(cohort.students[0].lab_avg_pct, 75);
  assert.equal(cohort.students[1].lab_avg_pct, 40);
  assert.equal(cohort.students[1].needs_lab_support, true);
  assert.equal(cohort.labStats.python_lab.mean, 65);
});

test('configurable lab marking pattern validates and computes percentages against custom max marks and optional combine', () => {
  const raw = [
    makeStudent('S1', 85, {}, [80, 80, 80], {
      python_lab: [25, 25], // 50 / 50 = 100% under 25+25 pattern
      dsa_lab: [20, 20], // 40 / 50 = 80%
      dsd_lab: [15, 15], // 30 / 50 = 60%
    }),
  ];

  const customComputed = computeStudentDerived(raw[0], {
    continuousMax: 25,
    examMax: 25,
    combineWithTheory: true,
    theoryWeightPct: 80,
  });

  assert.equal(customComputed.labScores.python_lab.pct, 100);
  assert.equal(customComputed.labScores.dsa_lab.pct, 80);
  assert.equal(customComputed.labScores.dsd_lab.pct, 60);
  assert.equal(customComputed.lab_avg_pct, 80);
  assert.equal(customComputed.lab_max_total_marks, 150);
  assert.equal(customComputed.combined_academic_avg, 80); // 80*0.8 + 80*0.2
});
