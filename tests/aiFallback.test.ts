import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildLocalAnalyticalInsight } from '../src/lib/aiFallback.ts';
import { analyzeCohort } from '../src/lib/analysis.ts';
import { loadAndValidateCsv } from '../src/lib/dataLoader.ts';
import { DEFAULT_SUPPORT_THRESHOLDS } from '../src/lib/riskDetection.ts';

test('buildLocalAnalyticalInsight generates 7-subject CIE 1/CIE 2/SEE, separate attendance, and 3-lab analytical summary', () => {
  const csv = fs.readFileSync(path.resolve(process.cwd(), 'data/student_performance.csv'), 'utf-8');
  const parsed = loadAndValidateCsv(csv);
  const analysis = analyzeCohort(parsed.students);

  const insight = buildLocalAnalyticalInsight(
    analysis,
    DEFAULT_SUPPORT_THRESHOLDS,
    'Simulated API key absence',
  );

  assert.equal(insight.source, 'local_fallback');
  assert.equal(insight.notice, 'Simulated API key absence');
  assert.ok(insight.classOverview.includes('CIE 1, CIE 2, and SEE'));
  assert.ok(insight.classOverview.includes(analysis.overallStats.mean.toFixed(1)));
  assert.ok(insight.classOverview.includes('classes attended'));
  assert.ok(insight.assessmentTrajectory.includes('CIE 1'));
  assert.ok(insight.assessmentTrajectory.includes('CIE 2'));
  assert.ok(insight.assessmentTrajectory.includes('SEE'));
  assert.ok(insight.labPerformanceAnalysis.includes('Python Lab'));
  assert.ok(insight.labPerformanceAnalysis.includes('DSA Lab'));
  assert.ok(insight.labPerformanceAnalysis.includes('DSD Lab'));
  assert.ok(insight.labPerformanceAnalysis.includes('separate lab attendance'));
  assert.ok(insight.attendancePatterns.includes('does not establish causation'));
  assert.ok(insight.academicSupportObservations.includes('declining CIE 1 → SEE progression'));
  assert.ok(insight.recommendations.length >= 3);
  assert.ok(insight.suggestedInterventions.length >= 3);
  assert.equal(/\bAssessment [123]\b/.test(insight.assessmentTrajectory), false);
});
