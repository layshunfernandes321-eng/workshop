import assert from 'node:assert/strict';
import test from 'node:test';
import { buildThemedChartLayout, getChartPalette } from '../src/lib/chartTheme.ts';

test('getChartPalette returns distinct light and dark chart color palettes', () => {
  const light = getChartPalette('light');
  const dark = getChartPalette('dark');

  assert.notEqual(light.plotBg, dark.plotBg);
  assert.notEqual(light.textPrimary, dark.textPrimary);
  assert.notEqual(light.gridColor, dark.gridColor);
  assert.equal(light.plotBg, '#FAF9F5');
  assert.equal(dark.plotBg, '#14171B');
});

test('buildThemedChartLayout applies theme-specific axis and hover styling', () => {
  const lightLayout = buildThemedChartLayout('light', {
    yaxis: { title: { text: 'Marks (%)' }, range: [0, 100] },
  });
  const darkLayout = buildThemedChartLayout('dark', {
    yaxis: { title: { text: 'Marks (%)' }, range: [0, 100] },
  });

  assert.equal(lightLayout.plot_bgcolor, '#FAF9F5');
  assert.equal(darkLayout.plot_bgcolor, '#14171B');
  assert.equal(lightLayout.font?.color, '#15181C');
  assert.equal(darkLayout.font?.color, '#F2EFE8');
});
