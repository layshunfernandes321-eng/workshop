import { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
import type { Config, Data, Layout, PlotMouseEvent } from 'plotly.js-dist-min';
import { buildThemedChartLayout } from '../lib/chartTheme';
import { useTheme } from '../lib/themeContext';

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  config?: Partial<Config>;
  className?: string;
  onPointClick?: (event: PlotMouseEvent) => void;
}

export function PlotlyChart({
  data,
  layout = {},
  config,
  className = 'w-full h-[360px]',
  onPointClick,
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout = buildThemedChartLayout(resolvedTheme, layout);

    const mergedConfig: Partial<Config> = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
      ...config,
    };

    let active = true;

    Plotly.react(el, data, mergedLayout, mergedConfig).then((plotDiv) => {
      if (!active) return;
      const plotlyEl = plotDiv as unknown as {
        removeAllListeners?: (event: string) => void;
        on?: (event: string, cb: (e: PlotMouseEvent) => void) => void;
      };
      if (plotlyEl.removeAllListeners) {
        plotlyEl.removeAllListeners('plotly_click');
      }
      if (plotlyEl.on && clickHandlerRef.current) {
        plotlyEl.on('plotly_click', (ev: PlotMouseEvent) => {
          clickHandlerRef.current?.(ev);
        });
      }
    });

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [data, layout, config, resolvedTheme]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) {
        Plotly.purge(el);
      }
    };
  }, []);

  return <div ref={containerRef} className={className} />;
}
