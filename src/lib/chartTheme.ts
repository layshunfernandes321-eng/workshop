import type { Layout } from 'plotly.js-dist-min';
import { ResolvedTheme } from './themeContext';

export interface ChartPalette {
  plotBg: string;
  paperBg: string;
  textPrimary: string;
  textMuted: string;
  gridColor: string;
  zeroLineColor: string;
  hoverBg: string;
  hoverBorder: string;
  hoverText: string;
  primarySeries: string;
  secondarySeries: string;
  tertiarySeries: string;
  warningSeries: string;
  neutralSeries: string;
  markerOutline: string;
  thresholdLine: string;
  heatmapScale: Array<[number, string]>;
  series7: string[];
}

export function getChartPalette(theme: ResolvedTheme): ChartPalette {
  if (theme === 'light') {
    return {
      plotBg: '#FAF9F5',
      paperBg: 'rgba(0,0,0,0)',
      textPrimary: '#15181C',
      textMuted: '#4A525D',
      gridColor: '#E5E2D9',
      zeroLineColor: '#CFC9BC',
      hoverBg: '#15181C',
      hoverBorder: '#15181C',
      hoverText: '#F5F4EF',
      primarySeries: '#4B6600',
      secondarySeries: '#1D242B',
      tertiarySeries: '#68707C',
      warningSeries: '#C2412D',
      neutralSeries: '#8E95A0',
      markerOutline: '#FFFFFF',
      thresholdLine: 'rgba(194, 65, 45, 0.55)',
      heatmapScale: [
        [0, '#D14E3A'],
        [0.5, '#EFECE4'],
        [1, '#A3CF15'],
      ],
      series7: [
        '#4B6600', // DSD
        '#1D4ED8', // DSA
        '#0F766E', // Computer Organisation
        '#15181C', // Mathematics
        '#B45309', // Python
        '#7C3AED', // Software Engineering
        '#C2412D', // UHV
      ],
    };
  }

  return {
    plotBg: '#14171B',
    paperBg: 'rgba(0,0,0,0)',
    textPrimary: '#F2EFE8',
    textMuted: '#9AA1AC',
    gridColor: '#232832',
    zeroLineColor: '#303744',
    hoverBg: '#1F242B',
    hoverBorder: '#363D49',
    hoverText: '#F2EFE8',
    primarySeries: '#C8F135',
    secondarySeries: '#F2EFE8',
    tertiarySeries: '#8E95A0',
    warningSeries: '#E87461',
    neutralSeries: '#6E7682',
    markerOutline: '#111316',
    thresholdLine: 'rgba(232, 116, 97, 0.55)',
    heatmapScale: [
      [0, '#E87461'],
      [0.5, '#1F242B'],
      [1, '#C8F135'],
    ],
    series7: [
      '#C8F135', // DSD
      '#60A5FA', // DSA
      '#2DD4BF', // Computer Organisation
      '#F2EFE8', // Mathematics
      '#FBBF24', // Python
      '#C084FC', // Software Engineering
      '#E87461', // UHV
    ],
  };
}

export function buildThemedChartLayout(
  theme: ResolvedTheme,
  overrides: Partial<Layout> = {},
): Partial<Layout> {
  const p = getChartPalette(theme);

  const baseAxis = {
    gridcolor: p.gridColor,
    zerolinecolor: p.zeroLineColor,
    tickfont: {
      family: '"JetBrains Mono", monospace',
      size: 11,
      color: p.textMuted,
    },
    title: {
      font: {
        family: '"Plus Jakarta Sans", sans-serif',
        size: 12,
        color: p.textMuted,
      },
    },
    automargin: true,
  };

  return {
    paper_bgcolor: p.paperBg,
    plot_bgcolor: p.plotBg,
    font: {
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
      color: p.textPrimary,
      size: 12,
    },
    hoverlabel: {
      bgcolor: p.hoverBg,
      bordercolor: p.hoverBorder,
      font: {
        family: '"Plus Jakarta Sans", sans-serif',
        color: p.hoverText,
        size: 12,
      },
    },
    legend: {
      orientation: 'h',
      y: 1.14,
      x: 0,
      font: { color: p.textMuted, size: 11 },
      bgcolor: 'rgba(0,0,0,0)',
      ...overrides.legend,
    },
    margin: { t: 38, r: 20, b: 48, l: 54, ...overrides.margin },
    autosize: true,
    ...overrides,
    xaxis: {
      ...baseAxis,
      ...overrides.xaxis,
    },
    yaxis: {
      ...baseAxis,
      ...overrides.yaxis,
    },
  };
}
