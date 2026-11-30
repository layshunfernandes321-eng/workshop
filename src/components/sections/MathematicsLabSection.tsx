import { useMemo, useState } from 'react';
import type { Data, Layout } from 'plotly.js-dist-min';
import { getChartPalette } from '../../lib/chartTheme';
import { useTheme } from '../../lib/themeContext';
import {
  CohortAnalysis,
  DescriptiveStats,
  LABS,
  LabKey,
  SUBJECTS,
  SubjectKey,
} from '../../lib/types';
import { PlotlyChart } from '../PlotlyChart';

interface MathematicsLabSectionProps {
  analysis: CohortAnalysis;
}

type MathTopic =
  | 'mean'
  | 'variance'
  | 'stddev'
  | 'median'
  | 'correlation'
  | 'regression';

type VariableKey = 'overall_avg' | 'lab_avg_pct' | 'attendance' | SubjectKey | LabKey;

export function MathematicsLabSection({ analysis }: MathematicsLabSectionProps) {
  const { resolvedTheme } = useTheme();
  const palette = getChartPalette(resolvedTheme);

  const [topic, setTopic] = useState<MathTopic>('regression');
  const [variable, setVariable] = useState<VariableKey>('overall_avg');
  const [showResiduals, setShowResiduals] = useState<boolean>(true);

  const statsMap: Record<VariableKey, { stats: DescriptiveStats; values: number[] }> =
    useMemo(() => {
      const map: Partial<Record<VariableKey, { stats: DescriptiveStats; values: number[] }>> = {
        overall_avg: {
          stats: analysis.overallStats,
          values: analysis.students.map((s) => s.overall_avg),
        },
        lab_avg_pct: {
          stats: analysis.labOverallStats,
          values: analysis.students.map((s) => s.lab_avg_pct),
        },
        attendance: {
          stats: analysis.attendanceStats,
          values: analysis.students.map((s) => s.attendance),
        },
      };
      for (const subj of SUBJECTS) {
        map[subj.key] = {
          stats: analysis.subjectStats[subj.key],
          values: analysis.students.map((s) => s.subjectAvgs[subj.key]),
        };
      }
      for (const lab of LABS) {
        map[lab.key] = {
          stats: analysis.labStats[lab.key],
          values: analysis.students.map((s) => s.labScores[lab.key].pct),
        };
      }
      return map as Record<VariableKey, { stats: DescriptiveStats; values: number[] }>;
    }, [analysis]);

  const currentVar = statsMap[variable];
  const sortedSample = useMemo(
    () => [...currentVar.values].sort((a, b) => a - b),
    [currentVar.values],
  );
  const sumValues = useMemo(
    () => currentVar.values.reduce((acc, v) => acc + v, 0),
    [currentVar.values],
  );

  // 9x9 Correlation Heatmap (Attendance, Overall Avg, + all 7 subjects)
  const heatmapData: Data[] = [
    {
      type: 'heatmap',
      z: analysis.correlations.matrix,
      x: analysis.correlations.labels,
      y: analysis.correlations.labels,
      zmin: -1,
      zmax: 1,
      colorscale: palette.heatmapScale,
      text: analysis.correlations.matrix.map((row) =>
        row.map((val) => val.toFixed(2)),
      ) as unknown as string[],
      texttemplate: '%{text}',
      textfont: {
        color: resolvedTheme === 'light' ? '#15181C' : '#F2EFE8',
        family: 'JetBrains Mono, monospace',
        size: 11,
      },
      hovertemplate: '%{y} vs %{x}<br>Pearson r = %{z:.4f}<extra></extra>',
    },
  ];

  const heatmapLayout: Partial<Layout> = {
    margin: { t: 24, r: 20, b: 96, l: 160 },
    xaxis: { tickangle: -28, automargin: true },
    yaxis: { autorange: 'reversed', automargin: true },
  };

  // Regression Scatter + Fit + Optional Residuals
  const regressionData: Data[] = useMemo(() => {
    const traces: Data[] = [];

    if (showResiduals) {
      const rx: Array<number | null> = [];
      const ry: Array<number | null> = [];
      for (const obs of analysis.regression.observations) {
        rx.push(obs.x, obs.x, null);
        ry.push(obs.y, obs.yHat, null);
      }
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: 'Residuals (y − ŷ)',
        x: rx,
        y: ry,
        line: { color: palette.thresholdLine, width: 1.2 },
        hoverinfo: 'skip',
      });
    }

    traces.push({
      type: 'scatter',
      mode: 'markers',
      name: 'Observed Students',
      x: analysis.regression.observations.map((o) => o.x),
      y: analysis.regression.observations.map((o) => o.y),
      customdata: analysis.regression.observations.map((o) => [
        o.name,
        o.student_id,
        o.yHat.toFixed(2),
        o.residual >= 0 ? `+${o.residual.toFixed(2)}` : o.residual.toFixed(2),
      ]),
      marker: {
        color: palette.secondarySeries,
        size: 8.5,
        line: { color: palette.markerOutline, width: 1 },
      },
      hovertemplate:
        '<b>%{customdata[0]}</b> (%{customdata[1]})<br>' +
        'Attendance (x): %{x:.1f}%<br>' +
        'Observed (y): %{y:.2f}%<br>' +
        'Fitted (ŷ): %{customdata[2]}% · Residual: %{customdata[3]}<extra></extra>',
    });

    if (analysis.regression.linePoints.length === 2) {
      traces.push({
        type: 'scatter',
        mode: 'lines',
        name: `Fitted Line (${analysis.regression.equation})`,
        x: analysis.regression.linePoints.map((p) => p.x),
        y: analysis.regression.linePoints.map((p) => p.y),
        line: { color: palette.primarySeries, width: 3 },
      });
    }

    return traces;
  }, [analysis.regression, showResiduals, palette]);

  const regressionLayout: Partial<Layout> = {
    xaxis: { title: { text: 'Attendance (%)' }, range: [44, 102] },
    yaxis: { title: { text: 'Overall 7-Subject Marks (%)' }, range: [15, 102] },
    margin: { t: 40, r: 20, b: 48, l: 54 },
  };

  // Univariate Histogram
  const histData: Data[] = [
    {
      type: 'histogram',
      x: currentVar.values,
      nbinsx: 10,
      marker: {
        color: resolvedTheme === 'light' ? 'rgba(75, 102, 0, 0.72)' : 'rgba(200, 241, 53, 0.72)',
        line: { color: palette.markerOutline, width: 1 },
      },
      name: currentVar.stats.label,
    },
  ];

  const histLayout: Partial<Layout> = {
    xaxis: { title: { text: `${currentVar.stats.label} (%)` } },
    yaxis: { title: { text: 'Student Count' } },
    shapes: [
      {
        type: 'line',
        x0: currentVar.stats.mean,
        x1: currentVar.stats.mean,
        y0: 0,
        y1: 1,
        yref: 'paper',
        line: { color: palette.secondarySeries, width: 2, dash: 'dash' },
      },
      {
        type: 'line',
        x0: currentVar.stats.median,
        x1: currentVar.stats.median,
        y0: 0,
        y1: 1,
        yref: 'paper',
        line: { color: palette.warningSeries, width: 2, dash: 'dot' },
      },
    ],
    annotations: [
      {
        x: currentVar.stats.mean,
        y: 0.96,
        yref: 'paper',
        text: `Mean ${currentVar.stats.mean.toFixed(1)}`,
        showarrow: false,
        font: { color: palette.secondarySeries, size: 11 },
        xanchor: 'left',
      },
      {
        x: currentVar.stats.median,
        y: 0.84,
        yref: 'paper',
        text: `Median ${currentVar.stats.median.toFixed(1)}`,
        showarrow: false,
        font: { color: palette.warningSeries, size: 11 },
        xanchor: 'right',
      },
    ],
    margin: { t: 28, r: 20, b: 46, l: 48 },
  };

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text-primary)]">
            The Mathematics Lab
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Interactive formulas, variable breakdowns, and live computations across all 7 subjects
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'mean', label: 'Mean' },
              { id: 'variance', label: 'Variance' },
              { id: 'stddev', label: 'Std Deviation' },
              { id: 'median', label: 'Median' },
              { id: 'correlation', label: 'Correlation' },
              { id: 'regression', label: 'Linear Regression' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTopic(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                topic === item.id
                  ? 'bg-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {(topic === 'mean' || topic === 'variance' || topic === 'stddev' || topic === 'median') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 editorial-card rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--text-editorial-muted)]">
                Interactive Formula Proof
              </span>
              <select
                aria-label="Select dataset variable"
                value={variable}
                onChange={(e) => setVariable(e.target.value as VariableKey)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <optgroup label="Theory Subjects (CIE 1 / CIE 2 / SEE)">
                  <option value="overall_avg">Overall Theory Marks (7 Subjects)</option>
                  <option value="attendance">Attendance (%)</option>
                  {SUBJECTS.map((subj) => (
                    <option key={subj.key} value={subj.key}>
                      {subj.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Practical Labs (Separate Category)">
                  <option value="lab_avg_pct">Practical Lab Overall (%)</option>
                  {LABS.map((lab) => (
                    <option key={lab.key} value={lab.key}>
                      {lab.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {topic === 'mean' && (
              <>
                <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  Arithmetic Mean (μ)
                </h3>
                <div className="bg-[#111316] text-[#C8F135] font-mono text-sm sm:text-base p-4 rounded-lg">
                  μ = (Σ xᵢ) / N = {sumValues.toFixed(2)} / {currentVar.stats.count} ={' '}
                  {currentVar.stats.mean.toFixed(2)}%
                </div>
                <div className="text-sm text-[var(--text-editorial-muted)] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-[var(--text-editorial)]">Variables:</strong>{' '}
                    <span className="font-mono">xᵢ</span> represents each student&apos;s{' '}
                    {currentVar.stats.label}, and{' '}
                    <span className="font-mono">N = {currentVar.stats.count}</span> is the cohort
                    count.
                  </p>
                  <p>
                    <strong className="text-[var(--text-editorial)]">Interpretation:</strong> The
                    class balance point is{' '}
                    <span className="font-mono font-semibold text-[var(--text-editorial)]">
                      {currentVar.stats.mean.toFixed(2)}%
                    </span>
                    . Comparing against the median ({currentVar.stats.median.toFixed(2)}%) highlights
                    whether outliers pull the average toward either tail.
                  </p>
                </div>
              </>
            )}

            {topic === 'variance' && (
              <>
                <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  Population Variance (σ²) vs. Sample Variance (s²)
                </h3>
                <div className="bg-[#111316] text-[#C8F135] font-mono text-sm p-4 rounded-lg space-y-1.5">
                  <div>
                    σ² = Σ(xᵢ − μ)² / N = {currentVar.stats.populationVariance.toFixed(2)}
                  </div>
                  <div className="text-[#C9C3B8] text-xs">
                    s² = Σ(xᵢ − x̄)² / (N − 1) = {currentVar.stats.sampleVariance.toFixed(2)}
                  </div>
                </div>
                <div className="text-sm text-[var(--text-editorial-muted)] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-[var(--text-editorial)]">
                      Why Population Variance?
                    </strong>{' '}
                    When analyzing all {currentVar.stats.count} records as the complete cohort under
                    review, dividing by <span className="font-mono">N</span> computes exact
                    population dispersion. Sample variance divides by{' '}
                    <span className="font-mono">N − 1</span> (Bessel&apos;s correction).
                  </p>
                  <p>
                    <strong className="text-[var(--text-editorial)]">Interpretation:</strong>{' '}
                    Population variance of{' '}
                    <span className="font-mono font-semibold text-[var(--text-editorial)]">
                      {currentVar.stats.populationVariance.toFixed(2)}
                    </span>{' '}
                    summarizes average squared distance from {currentVar.stats.mean.toFixed(1)}%.
                  </p>
                </div>
              </>
            )}

            {topic === 'stddev' && (
              <>
                <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  Population Standard Deviation (σ)
                </h3>
                <div className="bg-[#111316] text-[#C8F135] font-mono text-sm sm:text-base p-4 rounded-lg">
                  σ = √σ² = √{currentVar.stats.populationVariance.toFixed(2)} ={' '}
                  {currentVar.stats.populationStdDev.toFixed(2)} pts
                </div>
                <div className="text-sm text-[var(--text-editorial-muted)] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-[var(--text-editorial)]">Variables:</strong>{' '}
                    <span className="font-mono">σ</span> returns dispersion to percentage points.
                  </p>
                  <p>
                    <strong className="text-[var(--text-editorial)]">Interpretation:</strong>{' '}
                    Student {currentVar.stats.label} typically deviates by{' '}
                    <span className="font-mono font-semibold text-[var(--text-editorial)]">
                      ±{currentVar.stats.populationStdDev.toFixed(2)} points
                    </span>{' '}
                    around {currentVar.stats.mean.toFixed(1)}%.
                  </p>
                </div>
              </>
            )}

            {topic === 'median' && (
              <>
                <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  Cohort Median
                </h3>
                <div className="bg-[#111316] text-[#C8F135] font-mono text-sm sm:text-base p-4 rounded-lg">
                  Median (N = {currentVar.stats.count}) = {currentVar.stats.median.toFixed(2)}%
                </div>
                <div className="text-sm text-[var(--text-editorial-muted)] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-[var(--text-editorial)]">Definition:</strong> Middle
                    observation after sorting all {currentVar.stats.count} values from{' '}
                    {currentVar.stats.min.toFixed(1)}% to {currentVar.stats.max.toFixed(1)}%.
                  </p>
                  <p>
                    <strong className="text-[var(--text-editorial)]">Interpretation:</strong> Half
                    of the students scored at or above{' '}
                    <span className="font-mono font-semibold text-[var(--text-editorial)]">
                      {currentVar.stats.median.toFixed(2)}%
                    </span>
                    .
                  </p>
                </div>
              </>
            )}

            <div className="pt-4 border-t border-current/15">
              <div className="text-xs font-medium text-[var(--text-editorial-muted)] mb-2">
                Sorted Cohort Sample Slice (first 8 & last 4 values)
              </div>
              <div className="font-mono tabular-nums text-xs bg-black/15 dark:bg-white/60 text-[var(--text-editorial)] dark:text-[#121417] p-3 rounded-lg">
                [{sortedSample.slice(0, 8).map((v) => v.toFixed(1)).join(', ')} ...{' '}
                {sortedSample.slice(-4).map((v) => v.toFixed(1)).join(', ')}]
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 surface-card rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                Empirical Distribution: {currentVar.stats.label}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mb-3">
                Dashed line marks Mean · Dotted coral line marks Median
              </p>
              <PlotlyChart data={histData} layout={histLayout} className="w-full h-[320px]" />
            </div>

            <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-4 gap-3 font-mono tabular-nums text-xs">
              <div>
                <div className="text-[var(--text-muted)] font-sans">Min</div>
                <div className="text-sm text-[var(--text-primary)] font-semibold">
                  {currentVar.stats.min.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] font-sans">Median</div>
                <div className="text-sm text-[var(--coral-text)] font-semibold">
                  {currentVar.stats.median.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] font-sans">Mean</div>
                <div className="text-sm text-[var(--accent-text)] font-semibold">
                  {currentVar.stats.mean.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] font-sans">Max</div>
                <div className="text-sm text-[var(--text-primary)] font-semibold">
                  {currentVar.stats.max.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {topic === 'correlation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 surface-card rounded-xl p-5 sm:p-6">
            <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
              9×9 Pearson Correlation Matrix (r)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-2">
              Attendance, Overall Average, and all 7 subjects · Range [-1, +1]
            </p>
            <PlotlyChart data={heatmapData} layout={heatmapLayout} className="w-full h-[450px]" />
          </div>

          <div className="lg:col-span-5 surface-card rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                Key Correlation Findings
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Linear co-movement only — correlation does not establish causation
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {analysis.correlations.keyPairs.map((pair) => (
                <div key={`${pair.varA}-${pair.varB}`} className="py-3.5 first:pt-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {pair.varA} × {pair.varB}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                        pair.r >= 0.4 ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      r = {pair.r.toFixed(3)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {pair.interpretation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {topic === 'regression' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 surface-card rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <div>
                <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
                  Simple Linear Regression: Attendance → Overall 7-Subject Marks
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Fitted Ordinary Least Squares line (y = mx + c) across {analysis.studentCount}{' '}
                  observations
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showResiduals}
                  onChange={(e) => setShowResiduals(e.target.checked)}
                  className="accent-[#E87461]"
                />
                Show Residuals
              </label>
            </div>
            <PlotlyChart
              data={regressionData}
              layout={regressionLayout}
              className="w-full h-[380px]"
            />
          </div>

          <div className="lg:col-span-5 editorial-card rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="text-xs font-medium text-[var(--text-editorial-muted)]">
                Descriptive Linear Model (y = mx + c)
              </div>
              <div className="bg-[#111316] text-[#C8F135] font-mono text-base p-4 rounded-lg">
                {analysis.regression.equation}
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-current/15 font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    Slope (m)
                  </div>
                  <div className="text-lg font-semibold">
                    {analysis.regression.slope.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    Intercept (c)
                  </div>
                  <div className="text-lg font-semibold">
                    {analysis.regression.intercept.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-sans text-[var(--text-editorial-muted)]">
                    R-squared
                  </div>
                  <div className="text-lg font-semibold">
                    {analysis.regression.rSquared.toFixed(3)}
                  </div>
                </div>
              </div>

              <div className="text-sm text-[var(--text-editorial-muted)] space-y-2 leading-relaxed">
                <p>
                  <strong className="text-[var(--text-editorial)]">Formulas:</strong> Slope{' '}
                  <span className="font-mono">m = Σ(xᵢ−x̄)(yᵢ−ȳ) / Σ(xᵢ−x̄)²</span>, intercept{' '}
                  <span className="font-mono">c = ȳ − mx̄</span>, and{' '}
                  <span className="font-mono">R² = 1 − SS_res / SS_tot</span>.
                </p>
                <p>{analysis.regression.interpretation}</p>
              </div>
            </div>

            <div className="text-xs text-[var(--text-editorial-muted)] pt-3 border-t border-current/15">
              Caution: Linear regression describes historical co-variation within this dataset; it
              does not prove attendance causes marks or guarantee individual outcomes.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
