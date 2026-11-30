import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LABS, REQUIRED_COLUMNS, SUBJECTS } from '../src/lib/types.ts';

test('scripts/generate_dataset.py is deterministic with fixed SEED=42 and matches 43-column schema', () => {
  const scriptPath = path.resolve(process.cwd(), 'scripts/generate_dataset.py');
  const csvPath = path.resolve(process.cwd(), 'data/student_performance.csv');

  const dumpJson =
    'import sys, json; sys.path.insert(0, "scripts"); import generate_dataset as g; print(json.dumps(g.generate_students(40), sort_keys=True))';

  const run1 = execFileSync('python3', ['-c', dumpJson], { encoding: 'utf-8' });
  const run2 = execFileSync('python3', ['-c', dumpJson], { encoding: 'utf-8' });
  assert.equal(run1, run2, 'Two runs with SEED=42 must produce byte-identical data');

  const records = JSON.parse(run1) as Array<Record<string, string | number>>;
  assert.equal(records.length, 40);
  assert.ok(fs.existsSync(scriptPath));

  const diskCsv = fs.readFileSync(csvPath, 'utf-8').trim().split(/\r?\n/);
  assert.equal(diskCsv.length, 41); // 1 header + 40 student records

  const header = diskCsv[0].split(',');
  assert.equal(header.length, 43);
  assert.equal(header.length, REQUIRED_COLUMNS.length);
  for (const col of REQUIRED_COLUMNS) {
    assert.ok(header.includes(col), `Missing column ${col}`);
  }

  for (const row of records) {
    assert.ok(typeof row.student_id === 'string' && row.student_id.startsWith('STU-'));
    assert.ok(Number(row.attendance) >= 0 && Number(row.attendance) <= 100);
    assert.ok(Number(row.att_cie1) >= 0 && Number(row.att_cie1) <= 100);
    assert.ok(Number(row.att_cie2) >= 0 && Number(row.att_cie2) <= 100);
    assert.ok(Number(row.att_see) >= 0 && Number(row.att_see) <= 100);

    for (const subj of SUBJECTS) {
      for (const exam of ['cie1', 'cie2', 'see']) {
        const val = Number(row[`${subj.colPrefix}_${exam}`]);
        assert.ok(val >= 0 && val <= 100, `${subj.colPrefix}_${exam} out of bounds: ${val}`);
      }
      const satt = Number(row[`${subj.colPrefix}_attendance`]);
      assert.ok(satt >= 0 && satt <= 100, `${subj.colPrefix}_attendance out of bounds: ${satt}`);
    }

    for (const lab of LABS) {
      const cont = Number(row[`${lab.colPrefix}_continuous`]);
      const exam = Number(row[`${lab.colPrefix}_exam`]);
      const latt = Number(row[`${lab.colPrefix}_attendance`]);
      assert.ok(cont >= 0 && cont <= 50, `${lab.colPrefix}_continuous out of bounds: ${cont}`);
      assert.ok(exam >= 0 && exam <= 50, `${lab.colPrefix}_exam out of bounds: ${exam}`);
      assert.ok(latt >= 0 && latt <= 100, `${lab.colPrefix}_attendance out of bounds: ${latt}`);
    }
  }
});
