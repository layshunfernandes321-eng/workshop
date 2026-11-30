import assert from 'node:assert/strict';
import test from 'node:test';
import { computeStudentDerived } from '../src/lib/analysis.ts';
import {
  evaluateCohortSupport,
  evaluatePracticalLabSupport,
  evaluateStudentSupport,
} from '../src/lib/riskDetection.ts';
import { DEFAULT_LAB_CONFIG, LABS, StudentRaw, SUBJECTS } from '../src/lib/types.ts';

function studentWith(
  id: string,
  attendance: number,
  theoryTriplet: number | [number, number, number],
  labScore = 40,
  labAttendance = 85,
): StudentRaw {
  const [c1, c2, see] = Array.isArray(theoryTriplet)
    ? theoryTriplet
    : [theoryTriplet, theoryTriplet, theoryTriplet];
  const row: Record<string, string | number> = {
    student_id: id,
    name: `Student ${id}`,
    attendance,
    att_cie1: attendance,
    att_cie2: attendance,
    att_see: attendance,
  };
  for (const subj of SUBJECTS) {
    row[`${subj.colPrefix}_cie1`] = c1;
    row[`${subj.colPrefix}_cie2`] = c2;
    row[`${subj.colPrefix}_see`] = see;
    row[`${subj.colPrefix}_attendance`] = attendance;
  }
  for (const lab of LABS) {
    row[`${lab.colPrefix}_continuous`] = labScore;
    row[`${lab.colPrefix}_exam`] = labScore;
    row[`${lab.colPrefix}_attendance`] = labAttendance;
  }
  return row as unknown as StudentRaw;
}

test('classifies all 5 support priorities and on-track respectfully with explicit trigger reasons', () => {
  const both = computeStudentDerived(studentWith('S1', 60, 35));
  const acadOnly = computeStudentDerived(studentWith('S2', 85, 38));
  const attOnly = computeStudentDerived(studentWith('S3', 70, 72));
  const declining = computeStudentDerived(studentWith('S4', 86, [78, 74, 68])); // -10 pts CIE 1 -> SEE
  const labWeak = computeStudentDerived(studentWith('S5', 90, 82, 18, 85)); // 36% lab marks
  const labAttWeak = computeStudentDerived(studentWith('S6', 90, 82, 42, 60)); // 60% lab attendance
  const ok = computeStudentDerived(studentWith('S7', 90, 82, 42, 90));

  assert.equal(evaluateStudentSupport(both).priority, 'Higher priority for review');
  assert.equal(evaluateStudentSupport(acadOnly).priority, 'Academic review');
  assert.equal(evaluateStudentSupport(attOnly).priority, 'Attendance support');
  assert.equal(evaluateStudentSupport(declining).priority, 'Declining performance');
  assert.equal(evaluateStudentSupport(labWeak).priority, 'Practical lab support');
  assert.equal(evaluateStudentSupport(labAttWeak).priority, 'Practical lab support');
  assert.equal(evaluateStudentSupport(ok).priority, 'On track');
  assert.equal(evaluateStudentSupport(ok).flagged, false);
  assert.ok(evaluateStudentSupport(declining).reasons.some((r) => r.includes('CIE 1 to SEE')));
});

test('evaluates practical lab marks and lab attendance independently from theory thresholds', () => {
  const strongTheoryWeakLab = computeStudentDerived(
    studentWith('S1', 92, 85, 18, 90), // 36% lab marks
    DEFAULT_LAB_CONFIG,
  );
  const strongTheoryLowLabAtt = computeStudentDerived(
    studentWith('S2', 92, 85, 44, 60), // 60% lab attendance
    DEFAULT_LAB_CONFIG,
  );
  const weakTheoryStrongLab = computeStudentDerived(
    studentWith('S3', 92, 32, 44, 90), // 88% lab marks, 90% lab attendance
    DEFAULT_LAB_CONFIG,
  );

  const s1Eval = evaluateStudentSupport(strongTheoryWeakLab);
  assert.equal(s1Eval.academicConcern, false);
  assert.equal(s1Eval.attendanceConcern, false);
  assert.equal(s1Eval.labSupportNeeded, true);
  assert.equal(s1Eval.priority, 'Practical lab support');

  const labSupport = evaluatePracticalLabSupport(
    [strongTheoryWeakLab, strongTheoryLowLabAtt, weakTheoryStrongLab],
    DEFAULT_LAB_CONFIG,
  );
  assert.equal(labSupport.length, 2);
  assert.deepEqual(
    labSupport.map((x) => x.student.student_id).sort(),
    ['S1', 'S2'],
  );
});

test('responds dynamically to custom theory, attendance, and decline thresholds', () => {
  const students = [
    computeStudentDerived(studentWith('S1', 78, [60, 56, 52])), // avg 56, -8 pts decline
    computeStudentDerived(studentWith('S2', 85, 82)),
  ];

  const defaultRes = evaluateCohortSupport(students, {
    marksThreshold: 40,
    attendanceThreshold: 75,
    declineThreshold: 3,
  });
  assert.equal(defaultRes.flagged.length, 1);
  assert.equal(defaultRes.decliningCount, 1);
  assert.equal(defaultRes.flagged[0].priority, 'Declining performance');

  const strictRes = evaluateCohortSupport(students, {
    marksThreshold: 60,
    attendanceThreshold: 80,
    declineThreshold: 3,
  });
  assert.equal(strictRes.flagged.length, 1);
  assert.equal(strictRes.flagged[0].priority, 'Higher priority for review');
  assert.equal(strictRes.higherPriorityCount, 1);
});
