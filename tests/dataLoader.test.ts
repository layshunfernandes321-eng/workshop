import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAndValidateCsv, serializeStudentsToCsv } from '../src/lib/dataLoader.ts';
import { LABS, REQUIRED_COLUMNS, SUBJECTS } from '../src/lib/types.ts';

test('loads and validates 43-column 40-student synthetic dataset with attendance breakdown, CIE 1/CIE 2/SEE, and 3 Practical Labs', () => {
  const csvPath = path.resolve(process.cwd(), 'data/student_performance.csv');
  const csv = fs.readFileSync(csvPath, 'utf-8');
  const header = csv.split(/\r?\n/)[0].split(',');

  assert.equal(header.length, REQUIRED_COLUMNS.length);
  assert.equal(header.length, 43);
  for (const col of REQUIRED_COLUMNS) {
    assert.ok(header.includes(col), `Missing expected column: ${col}`);
  }
  assert.equal(header.some((c) => c.includes('_assessment_')), false);

  const res = loadAndValidateCsv(csv);
  assert.equal(res.report.valid, true);
  assert.equal(res.students.length, 40);
  assert.equal(res.report.duplicatesRemoved, 0);
  assert.equal(res.report.outOfRangeClamped, 0);
});

test('rejects empty CSV and missing required columns gracefully', () => {
  const emptyRes = loadAndValidateCsv('');
  assert.equal(emptyRes.report.valid, false);
  assert.ok(emptyRes.report.error?.toLowerCase().includes('empty'));

  const badCols = loadAndValidateCsv('id,name,score\n1,Alice,88');
  assert.equal(badCols.report.valid, false);
  assert.ok(badCols.report.error?.includes('Missing required columns'));
});

test('deduplicates student_id, imputes missing marks, clamps attendance and lab marks against configured maximums', () => {
  const headers = REQUIRED_COLUMNS.join(',');

  const buildRow = (
    id: string,
    name: string,
    att: string,
    overrides: Record<string, string> = {},
  ) => {
    const map: Record<string, string> = {
      student_id: id,
      name,
      attendance: att,
      att_cie1: '80',
      att_cie2: '82',
      att_see: '84',
    };
    for (const subj of SUBJECTS) {
      map[`${subj.colPrefix}_cie1`] = '70';
      map[`${subj.colPrefix}_cie2`] = '72';
      map[`${subj.colPrefix}_see`] = '75';
      map[`${subj.colPrefix}_attendance`] = '82.5';
    }
    for (const lab of LABS) {
      map[`${lab.colPrefix}_continuous`] = '20';
      map[`${lab.colPrefix}_exam`] = '22';
      map[`${lab.colPrefix}_attendance`] = '85';
    }
    Object.assign(map, overrides);
    return REQUIRED_COLUMNS.map((col) => map[col]).join(',');
  };

  const dirtyCsv = [
    headers,
    buildRow('S1', 'Alice', '115', {
      dsa_cie2: '',
      python_lab_continuous: '32',
      dsd_lab_attendance: '108',
    }),
    buildRow('S1', 'Alice Duplicate', '50', { dsa_cie2: '10' }),
    buildRow('S2', 'Bob', '85', {
      dsa_cie2: '80',
      dsd_see: '-12',
    }),
  ].join('\n');

  const res = loadAndValidateCsv(dirtyCsv, { continuousMax: 25, examMax: 25 });
  assert.equal(res.report.valid, true);
  assert.equal(res.students.length, 2);
  assert.equal(res.report.duplicatesRemoved, 1);
  // Clamped: S1 attendance 115->100, S1 python_lab_continuous 32->25, S1 dsd_lab_attendance 108->100, S2 dsd_see -12->0
  assert.equal(res.report.outOfRangeClamped, 4);
  assert.equal(res.report.missingValuesImputed, 1);
  assert.equal(res.students[0].attendance, 100);
  assert.equal(res.students[0].dsa_cie2, 80); // imputed from S2
  assert.equal(res.students[0].python_lab_continuous, 25); // clamped to configured lab max
  assert.equal(res.students[0].dsd_lab_attendance, 100); // clamped lab attendance
  assert.equal(res.students[1].dsd_see, 0);

  const exported = serializeStudentsToCsv(res.students);
  assert.ok(exported.startsWith(headers));
  assert.ok(exported.includes('S1,Alice,100'));
});
