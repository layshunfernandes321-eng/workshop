import { useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { buildLocalAnalyticalInsight } from '../../lib/aiFallback';
import { evaluateCohortSupport, evaluatePracticalLabSupport } from '../../lib/riskDetection';
import { CohortAnalysis, InsightReport, LABS, SUBJECTS, SupportThresholds } from '../../lib/types';

interface InsightStudioSectionProps {
  analysis: CohortAnalysis;
  thresholds: SupportThresholds;
}

export function InsightStudioSection({ analysis, thresholds }: InsightStudioSectionProps) {
  const [report, setReport] = useState<InsightReport>(() =>
    buildLocalAnalyticalInsight(analysis, thresholds),
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setReport(buildLocalAnalyticalInsight(analysis, thresholds));
  }, [analysis, thresholds]);

  const handleGenerateGemini = async () => {
    setLoading(true);
    const support = evaluateCohortSupport(analysis.students, thresholds, analysis.labConfig);
    const labSupport = evaluatePracticalLabSupport(analysis.students, analysis.labConfig);

    const subjectsPayload: Record<
      string,
      { mean: number; median: number; stdDev: number; attendanceMean: number }
    > = {};
    for (const subj of SUBJECTS) {
      const stats = analysis.subjectStats[subj.key];
      subjectsPayload[subj.label] = {
        mean: stats.mean,
        median: stats.median,
        stdDev: stats.populationStdDev,
        attendanceMean: analysis.attendanceSummary.subjectStats[subj.key].mean,
      };
    }

    const byLabPayload: Record<
      string,
      { mean: number; median: number; stdDev: number; attendanceMean: number }
    > = {};
    for (const lab of LABS) {
      const stats = analysis.labStats[lab.key];
      byLabPayload[lab.label] = {
        mean: stats.mean,
        median: stats.median,
        stdDev: stats.populationStdDev,
        attendanceMean: analysis.attendanceSummary.labStats[lab.key].mean,
      };
    }

    // Send strictly aggregated theory (CIE 1 -> CIE 2 -> SEE), attendance analytics, and separate practical lab statistics (zero student PII)
    const payload = {
      studentCount: analysis.studentCount,
      overallMean: analysis.overallStats.mean,
      overallMedian: analysis.overallStats.median,
      overallPopVariance: analysis.overallStats.populationVariance,
      overallPopStdDev: analysis.overallStats.populationStdDev,
      overallMin: analysis.overallStats.min,
      overallMax: analysis.overallStats.max,
      attendanceMean: analysis.attendanceStats.mean,
      attendanceStdDev: analysis.attendanceStats.populationStdDev,
      attendanceSummary: {
        theoryMean: analysis.attendanceSummary.overallTheoryStats.mean,
        theoryPresent: analysis.attendanceSummary.cohortTheoryCounts.present,
        theoryAbsent: analysis.attendanceSummary.cohortTheoryCounts.absent,
        theoryTotal: analysis.attendanceSummary.cohortTheoryCounts.total,
        labMean: analysis.attendanceSummary.overallLabStats.mean,
        labPresent: analysis.attendanceSummary.cohortLabCounts.present,
        labAbsent: analysis.attendanceSummary.cohortLabCounts.absent,
        labTotal: analysis.attendanceSummary.cohortLabCounts.total,
        trendMeans: analysis.attendanceSummary.trendMeans,
      },
      subjects: subjectsPayload,
      trajectory: {
        cie1Mean: analysis.trajectory.cie1Mean,
        cie2Mean: analysis.trajectory.cie2Mean,
        seeMean: analysis.trajectory.seeMean,
        deltaCie1Cie2: analysis.trajectory.deltaCie1Cie2,
        deltaCie2See: analysis.trajectory.deltaCie2See,
        deltaCie1See: analysis.trajectory.deltaCie1See,
        improvingCount: analysis.trajectory.cohortCounts.improving,
        steadyCount: analysis.trajectory.cohortCounts.steady,
        decliningCount: analysis.trajectory.cohortCounts.declining,
      },
      labs: {
        overallMean: analysis.labOverallStats.mean,
        overallMedian: analysis.labOverallStats.median,
        overallStdDev: analysis.labOverallStats.populationStdDev,
        markingPattern: `${analysis.labConfig.continuousLabel} (0-${analysis.labConfig.continuousMax}) + ${analysis.labConfig.examLabel} (0-${analysis.labConfig.examMax})`,
        supportThresholdPct: analysis.labConfig.supportThresholdPct,
        labAttendanceThresholdPct: analysis.labConfig.labAttendanceThresholdPct,
        supportFlaggedCount: labSupport.length,
        byLab: byLabPayload,
      },
      correlations: analysis.correlations.keyPairs.map((p) => ({
        pair: `${p.varA} vs ${p.varB}`,
        r: p.r,
      })),
      regression: {
        slope: analysis.regression.slope,
        intercept: analysis.regression.intercept,
        rSquared: analysis.regression.rSquared,
        equation: analysis.regression.equation,
      },
      supportSummary: {
        marksThreshold: thresholds.marksThreshold,
        attendanceThreshold: thresholds.attendanceThreshold,
        declineThreshold: thresholds.declineThreshold ?? 3,
        totalFlagged: support.flagged.length,
        higherPriorityCount: support.higherPriorityCount,
        academicOnlyCount: support.academicOnlyCount,
        attendanceOnlyCount: support.attendanceOnlyCount,
        decliningCount: support.decliningCount,
        labSupportCount: support.labSupportCount,
      },
    };

    try {
      const res = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const notice =
          typeof data?.error === 'string'
            ? data.error
            : 'Gemini API unavailable. Displaying data-driven local analytical summary.';
        setReport(buildLocalAnalyticalInsight(analysis, thresholds, notice));
        return;
      }

      setReport(data as InsightReport);
    } catch {
      setReport(
        buildLocalAnalyticalInsight(
          analysis,
          thresholds,
          'Network error reaching /api/insights. Displaying data-driven local analytical summary.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetLocal = () => {
    setReport(buildLocalAnalyticalInsight(analysis, thresholds));
  };

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
            Insight Studio
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {report.source === 'gemini'
              ? `Generated via ${report.modelName ?? 'Gemini'} using aggregated 7-subject (CIE 1 → CIE 2 → SEE) and 3-lab statistics (zero student PII transmitted)`
              : 'Active Engine: Local Analytical Summary (computed from 7 theory subjects CIE 1 → CIE 2 → SEE and 3 practical labs)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleResetLocal}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Local Summary
          </button>
          <button
            type="button"
            onClick={handleGenerateGemini}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-fill)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-fill-hover)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Generating Gemini Brief...' : 'Generate Gemini Summary'}
          </button>
        </div>
      </div>

      {report.notice && (
        <div className="surface-card border-[var(--coral-text)] rounded-xl px-5 py-3.5 text-xs text-[var(--text-primary)]">
          <span className="font-semibold text-[var(--coral-text)]">Fallback Notice: </span>
          {report.notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 editorial-card rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-[var(--text-editorial-muted)] pb-4 border-b border-current/15">
            <span>
              Source:{' '}
              {report.source === 'gemini'
                ? `Gemini Analytical Brief (${report.modelName ?? 'gemini'})`
                : 'Local Analytical Engine'}
            </span>
            <span className="font-mono tabular-nums">
              {new Date(report.generatedAt).toLocaleTimeString()}
            </span>
          </div>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              01. Class Theory Overview
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.classOverview}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              02. Performance Patterns &amp; Dispersion
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.performancePatterns}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              03. 7-Subject Theory Analysis
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.subjectAnalysis}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              04. Practical Lab Performance (Separate Category)
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.labPerformanceAnalysis}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              05. Attendance &amp; Theory Marks Relationship
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.attendancePatterns}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              06. Examination Progression (CIE 1 → CIE 2 → SEE)
            </h3>
            <p className="text-sm text-[var(--text-editorial-muted)] leading-relaxed">
              {report.assessmentTrajectory}
            </p>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="surface-card rounded-xl p-6 space-y-3">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--coral-text)]">
              Academic &amp; Practical Support Observations
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {report.academicSupportObservations}
            </p>
          </section>

          <section className="surface-card rounded-xl p-6 space-y-4">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--accent-text)]">
              Supportive Recommendations
            </h3>
            <ul className="space-y-3 text-sm">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[var(--accent-text)] mt-0.5">
                    0{idx + 1}
                  </span>
                  <span className="leading-relaxed text-[var(--text-secondary)]">{rec}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface-card rounded-xl p-6 space-y-4">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
              Suggested Academic &amp; Lab Interventions
            </h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] list-disc pl-4">
              {report.suggestedInterventions.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
