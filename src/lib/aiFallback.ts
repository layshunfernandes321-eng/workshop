import { evaluateCohortSupport, evaluatePracticalLabSupport } from './riskDetection';
import {
  CohortAnalysis,
  InsightReport,
  LABS,
  SUBJECTS,
  SupportThresholds,
} from './types';

/**
 * Generates a genuinely data-driven analytical summary strictly from computed
 * cohort statistics across 7 theory subjects (CIE 1 -> CIE 2 -> SEE), theory
 * & lab attendance records, and 3 separate practical labs.
 */
export function buildLocalAnalyticalInsight(
  analysis: CohortAnalysis,
  thresholds: SupportThresholds,
  notice?: string,
): InsightReport {
  const {
    studentCount,
    overallStats,
    attendanceSummary,
    subjectStats,
    correlations,
    regression,
    trajectory,
    labConfig,
    labOverallStats,
    labStats,
    labCorrelations,
  } = analysis;

  const support = evaluateCohortSupport(analysis.students, thresholds, labConfig);
  const labSupport = evaluatePracticalLabSupport(analysis.students, labConfig);

  const subjectsSorted = SUBJECTS.map((subj) => ({
    name: subj.label,
    stats: subjectStats[subj.key],
  })).sort((a, b) => b.stats.mean - a.stats.mean);

  const topSubject = subjectsSorted[0];
  const secondSubject = subjectsSorted[1];
  const lowestSubject = subjectsSorted[subjectsSorted.length - 1];
  const spreadGap = (topSubject.stats.mean - lowestSubject.stats.mean).toFixed(1);

  const labsSorted = LABS.map((lab) => ({
    name: lab.label,
    stats: labStats[lab.key],
  })).sort((a, b) => b.stats.mean - a.stats.mean);

  const topLab = labsSorted[0];
  const lowestLab = labsSorted[labsSorted.length - 1];
  const strongLabPair = [...labCorrelations].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];

  const attCorr = correlations.keyPairs[0];
  const strongestSubjPair = [...correlations.keyPairs.slice(1)].sort(
    (a, b) => Math.abs(b.r) - Math.abs(a.r),
  )[0];

  const highPerformers = analysis.students.filter((s) => s.overall_avg >= 75).length;
  const developingCount = analysis.students.filter(
    (s) => s.overall_avg >= thresholds.marksThreshold && s.overall_avg < 75,
  ).length;

  const classOverview =
    `Across ${studentCount} students and 7 theory subjects (evaluated through CIE 1, CIE 2, and SEE), the cohort recorded an overall theory mean of ${overallStats.mean.toFixed(1)}% (median ${overallStats.median.toFixed(1)}%, population SD ${overallStats.populationStdDev.toFixed(1)} pts) alongside ${attendanceSummary.overallTheoryStats.mean.toFixed(1)}% theory attendance (${attendanceSummary.cohortTheoryCounts.present}/${attendanceSummary.cohortTheoryCounts.total} classes attended). Theory marks span from ${overallStats.min.toFixed(1)}% to ${overallStats.max.toFixed(1)}%.`;

  const performancePatterns =
    `${highPerformers} students (${((highPerformers / Math.max(1, studentCount)) * 100).toFixed(0)}%) sit in the strong theory performance band (≥ 75%), ${developingCount} sit in the developing band, and ${support.flagged.length} trigger at least one support indicator (low marks, low attendance, declining trend, or practical lab support). Population variance in theory marks is ${overallStats.populationVariance.toFixed(1)}, reinforcing differentiated pacing.`;

  const subjectAnalysis =
    `Across the 7 theory subjects, ${topSubject.name} leads with a mean of ${topSubject.stats.mean.toFixed(1)}% (SD ${topSubject.stats.populationStdDev.toFixed(1)}), followed by ${secondSubject.name} (${secondSubject.stats.mean.toFixed(1)}%), whereas ${lowestSubject.name} sits lowest at ${lowestSubject.stats.mean.toFixed(1)}% (a ${spreadGap}-point subject spread). ${strongestSubjPair ? `${strongestSubjPair.varA} and ${strongestSubjPair.varB} display the strongest inter-subject correlation (r = ${strongestSubjPair.r.toFixed(3)}), reflecting shared quantitative or systems foundations.` : ''}`;

  const labPerformanceAnalysis =
    `Tracked independently from theory exams (${labConfig.continuousMax} ${labConfig.continuousLabel} + ${labConfig.examMax} ${labConfig.examLabel} = ${labConfig.continuousMax + labConfig.examMax}), the 3 practical labs average ${labOverallStats.mean.toFixed(1)}% overall with ${attendanceSummary.overallLabStats.mean.toFixed(1)}% separate lab attendance (${attendanceSummary.cohortLabCounts.present}/${attendanceSummary.cohortLabCounts.total} sessions). ${topLab.name} leads at ${topLab.stats.mean.toFixed(1)}% while ${lowestLab.name} averages ${lowestLab.stats.mean.toFixed(1)}%. ${strongLabPair ? `${strongLabPair.varA} and ${strongLabPair.varB} correlate at r = ${strongLabPair.r.toFixed(3)}, and ` : ''}${labSupport.length} learners fall below practical marks (<${labConfig.supportThresholdPct}%) or lab attendance (<${labConfig.labAttendanceThresholdPct}%) thresholds.`;

  const attendancePatterns =
    `Theory attendance (${attendanceSummary.overallTheoryStats.mean.toFixed(1)}% mean, shifting ${attendanceSummary.trendMeans.delta13 >= 0 ? '+' : ''}${attendanceSummary.trendMeans.delta13.toFixed(1)} pts from CIE 1 to SEE windows) correlates ${attCorr.direction === 'negligible' ? 'negligibly' : attCorr.direction + 'ly'} with overall theory marks (r = ${attCorr.r.toFixed(3)}). In simple linear regression (${regression.equation}), attendance accounts for ${(regression.rSquared * 100).toFixed(1)}% of observed variance (R² = ${regression.rSquared.toFixed(3)}). Correlation summarizes linear co-movement only and does not establish causation.`;

  const assessmentTrajectory =
    `Across the examination sequence, cohort theory averages moved from ${trajectory.cie1Mean.toFixed(1)}% in CIE 1 to ${trajectory.cie2Mean.toFixed(1)}% in CIE 2 (internal progression ${trajectory.deltaCie1Cie2 >= 0 ? '+' : ''}${trajectory.deltaCie1Cie2.toFixed(1)} pts) and ${trajectory.seeMean.toFixed(1)}% in SEE (final exam progression ${trajectory.deltaCie2See >= 0 ? '+' : ''}${trajectory.deltaCie2See.toFixed(1)} pts), yielding an overall CIE 1 → SEE shift of ${trajectory.deltaCie1See >= 0 ? '+' : ''}${trajectory.deltaCie1See.toFixed(1)} pts (${trajectory.direction.toLowerCase()}). Individually, ${trajectory.cohortCounts.improving} learners improved by ≥ 3 pts overall while ${trajectory.cohortCounts.declining} declined by ≥ 3 pts.`;

  const academicSupportObservations =
    support.flagged.length === 0
      ? `Under active thresholds (theory < ${thresholds.marksThreshold}%, attendance < ${thresholds.attendanceThreshold}%, lab < ${labConfig.supportThresholdPct}%), zero students are surfaced for review.`
      : `Under active thresholds (theory < ${thresholds.marksThreshold}%, attendance < ${thresholds.attendanceThreshold}%), ${support.flagged.length} students trigger at least one review indicator: ${support.higherPriorityCount} meet both low marks and low attendance (higher priority), ${support.academicOnlyCount} show low theory marks alone, ${support.attendanceOnlyCount} show low attendance alone, ${support.decliningCount} show declining CIE 1 → SEE progression, and ${labSupport.length} need additional practical lab support.`;

  const recommendations = [
    `Prioritize targeted concept reinforcement in ${lowestSubject.name} (theory mean ${lowestSubject.stats.mean.toFixed(1)}%), particularly bridging gaps between CIE 2 and SEE.`,
    support.higherPriorityCount > 0
      ? `Conduct one-on-one supportive check-ins with the ${support.higherPriorityCount} higher-priority students before the next examination cycle to address both attendance barriers and core concepts.`
      : `Maintain early check-ins for students whose theory or subject attendance dips below ${thresholds.attendanceThreshold}% to prevent compounded learning gaps.`,
    `Schedule hands-on practical mentoring for the ${labSupport.length} learners below practical thresholds in ${lowestLab.name} and paired lab sessions without mixing practical marks into theory scores.`,
  ];

  const suggestedInterventions = [
    `Weekly problem-solving clinics for ${lowestSubject.name} targeting common CIE 1 / CIE 2 misconceptions prior to SEE.`,
    `Dedicated hands-on lab debugging and experiment walkthrough sessions centered on ${lowestLab.name} (${labConfig.continuousLabel} and ${labConfig.examLabel}).`,
    `Early-warning attendance outreach combining missed-session summaries with structured catch-up milestones across both theory classes and practical lab sessions.`,
  ];

  return {
    source: 'local_fallback',
    generatedAt: new Date().toISOString(),
    notice,
    classOverview,
    performancePatterns,
    subjectAnalysis,
    labPerformanceAnalysis,
    attendancePatterns,
    assessmentTrajectory,
    academicSupportObservations,
    recommendations,
    suggestedInterventions,
  };
}
