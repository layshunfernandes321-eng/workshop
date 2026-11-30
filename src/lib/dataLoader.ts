import {
  CleaningChange,
  DEFAULT_LAB_CONFIG,
  LabAssessmentConfig,
  LoadDatasetResult,
  NUMERIC_COLUMNS,
  NumericColumn,
  REQUIRED_COLUMNS,
  StudentRaw,
} from './types';

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function normalizeLabConfig(config?: Partial<LabAssessmentConfig>): LabAssessmentConfig {
  const merged = { ...DEFAULT_LAB_CONFIG, ...config };
  const continuousMax = Number.isFinite(merged.continuousMax)
    ? Math.max(1, Math.min(500, Math.round(merged.continuousMax)))
    : DEFAULT_LAB_CONFIG.continuousMax;
  const examMax = Number.isFinite(merged.examMax)
    ? Math.max(1, Math.min(500, Math.round(merged.examMax)))
    : DEFAULT_LAB_CONFIG.examMax;
  const supportThresholdPct = Number.isFinite(merged.supportThresholdPct)
    ? Math.max(10, Math.min(90, Math.round(merged.supportThresholdPct)))
    : DEFAULT_LAB_CONFIG.supportThresholdPct;
  const labAttendanceThresholdPct = Number.isFinite(merged.labAttendanceThresholdPct)
    ? Math.max(40, Math.min(95, Math.round(merged.labAttendanceThresholdPct)))
    : DEFAULT_LAB_CONFIG.labAttendanceThresholdPct;
  const theoryWeightPct = Number.isFinite(merged.theoryWeightPct)
    ? Math.max(10, Math.min(95, Math.round(merged.theoryWeightPct)))
    : DEFAULT_LAB_CONFIG.theoryWeightPct;

  return {
    continuousLabel: merged.continuousLabel?.trim() || DEFAULT_LAB_CONFIG.continuousLabel,
    continuousMax,
    examLabel: merged.examLabel?.trim() || DEFAULT_LAB_CONFIG.examLabel,
    examMax,
    supportThresholdPct,
    labAttendanceThresholdPct,
    combineWithTheory: Boolean(merged.combineWithTheory),
    theoryWeightPct,
  };
}

export function getColumnMaxBound(col: NumericColumn, labConfig: LabAssessmentConfig): number {
  if (col.endsWith('_continuous')) return labConfig.continuousMax;
  if (col.endsWith('_exam')) return labConfig.examMax;
  return 100;
}

/**
 * Parses RFC-4180 CSV text into a 2D array of trimmed strings.
 * Handles quoted fields, escaped quotes (""), and CRLF/LF line endings.
 */
export function parseCsvRows(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }

  return rows;
}

/**
 * Validates, cleans, and normalizes CSV student data against theory (0-100),
 * subject/lab attendance (0-100), and configurable practical lab max bounds.
 * Never throws on malformed user input; returns a structured CleaningReport.
 */
export function loadAndValidateCsv(
  csvText: string,
  labConfigInput?: Partial<LabAssessmentConfig>,
): LoadDatasetResult {
  const labConfig = normalizeLabConfig(labConfigInput);

  const emptyReport = (error: string): LoadDatasetResult => ({
    students: [],
    report: {
      valid: false,
      error,
      totalRowsRead: 0,
      validRowsOutput: 0,
      duplicatesRemoved: 0,
      rowsDropped: 0,
      missingValuesImputed: 0,
      outOfRangeClamped: 0,
      changes: [],
      warnings: [],
    },
  });

  if (!csvText || !csvText.trim()) {
    return emptyReport('The uploaded CSV file is empty. Please provide a header row and student records.');
  }

  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return emptyReport('No readable rows were found in the CSV file.');
  }

  const rawHeaders = rows[0].map((h) => h.trim().toLowerCase());
  const missingCols = REQUIRED_COLUMNS.filter((col) => !rawHeaders.includes(col));
  if (missingCols.length > 0) {
    return emptyReport(
      `Incompatible CSV structure. Missing required columns: ${missingCols.join(', ')}.`,
    );
  }

  const dataRows = rows.slice(1).filter((r) => r.some((cell) => cell !== ''));
  if (dataRows.length === 0) {
    return emptyReport('The CSV contains headers but zero student data rows.');
  }

  const headerIndex = new Map<string, number>();
  rawHeaders.forEach((h, idx) => {
    if (!headerIndex.has(h)) headerIndex.set(h, idx);
  });

  const changes: CleaningChange[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();

  let duplicatesRemoved = 0;
  let rowsDropped = 0;
  let missingValuesImputed = 0;
  let outOfRangeClamped = 0;

  interface DraftRecord {
    rowNumber: number;
    student_id: string;
    name: string;
    values: Record<NumericColumn, number | null>;
  }

  const drafts: DraftRecord[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    const rowNumber = i + 2;

    const getCell = (col: string): string => {
      const idx = headerIndex.get(col);
      if (idx === undefined || idx >= row.length) return '';
      return row[idx].trim();
    };

    let studentId = getCell('student_id');
    let name = getCell('name');

    if (!studentId && !name) {
      rowsDropped++;
      changes.push({
        rowNumber,
        studentId: 'Unknown',
        field: 'student_id / name',
        issue: 'Both student_id and name are missing',
        action: 'Dropped unidentifiable row',
      });
      continue;
    }

    if (!studentId) {
      studentId = `AUTO-${1000 + rowNumber}`;
      changes.push({
        rowNumber,
        studentId,
        field: 'student_id',
        issue: 'Missing student_id',
        action: `Assigned synthetic identifier ${studentId}`,
      });
    }

    if (!name) {
      name = `Student ${studentId}`;
      changes.push({
        rowNumber,
        studentId,
        field: 'name',
        issue: 'Missing student name',
        action: `Assigned placeholder "${name}"`,
      });
    }

    if (seenIds.has(studentId)) {
      duplicatesRemoved++;
      changes.push({
        rowNumber,
        studentId,
        field: 'student_id',
        issue: `Duplicate student_id "${studentId}"`,
        action: 'Removed duplicate record (kept first occurrence)',
      });
      continue;
    }
    seenIds.add(studentId);

    const parsedValues = {} as Record<NumericColumn, number | null>;
    let numericCount = 0;

    for (const col of NUMERIC_COLUMNS) {
      const maxBound = getColumnMaxBound(col, labConfig);
      const raw = getCell(col);
      if (raw === '' || raw.toLowerCase() === 'na' || raw.toLowerCase() === 'null' || raw === '-') {
        parsedValues[col] = null;
        continue;
      }

      const cleanedNumStr = raw.replace(/%$/, '').trim();
      const num = Number(cleanedNumStr);
      if (!Number.isFinite(num)) {
        parsedValues[col] = null;
        changes.push({
          rowNumber,
          studentId,
          field: col,
          issue: `Non-numeric value "${raw}"`,
          action: 'Flagged for column-mean imputation',
        });
      } else if (num < 0 || num > maxBound) {
        const clamped = round1(Math.max(0, Math.min(maxBound, num)));
        parsedValues[col] = clamped;
        numericCount++;
        outOfRangeClamped++;
        changes.push({
          rowNumber,
          studentId,
          field: col,
          issue: `Out-of-range value ${num} (configured bounds 0–${maxBound})`,
          action: `Clamped to ${clamped}`,
        });
      } else {
        parsedValues[col] = round1(num);
        numericCount++;
      }
    }

    if (numericCount === 0) {
      rowsDropped++;
      changes.push({
        rowNumber,
        studentId,
        field: 'all numeric fields',
        issue: 'Row has no valid numeric observations',
        action: 'Dropped unrecoverable row',
      });
      continue;
    }

    drafts.push({
      rowNumber,
      student_id: studentId,
      name,
      values: parsedValues,
    });
  }

  if (drafts.length === 0) {
    return {
      students: [],
      report: {
        valid: false,
        error: 'All rows were rejected during validation because no valid numeric student records remained.',
        totalRowsRead: dataRows.length,
        validRowsOutput: 0,
        duplicatesRemoved,
        rowsDropped,
        missingValuesImputed: 0,
        outOfRangeClamped,
        changes,
        warnings,
      },
    };
  }

  const columnMeans = {} as Record<NumericColumn, number>;
  for (const col of NUMERIC_COLUMNS) {
    const maxBound = getColumnMaxBound(col, labConfig);
    const vals = drafts
      .map((d) => d.values[col])
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const sum = vals.reduce((acc, v) => acc + v, 0);
      columnMeans[col] = round1(sum / vals.length);
    } else {
      const neutral = round1(maxBound * 0.5);
      columnMeans[col] = neutral;
      warnings.push(`Column "${col}" contained no valid numbers; imputed with midpoint ${neutral}.`);
    }
  }

  const students: StudentRaw[] = drafts.map((d) => {
    const finalRecord: Record<string, string | number> = {
      student_id: d.student_id,
      name: d.name,
    };

    for (const col of NUMERIC_COLUMNS) {
      const v = d.values[col];
      if (v === null) {
        const imputed = columnMeans[col];
        finalRecord[col] = imputed;
        missingValuesImputed++;
        changes.push({
          rowNumber: d.rowNumber,
          studentId: d.student_id,
          field: col,
          issue: 'Missing or invalid numeric observation',
          action: `Imputed with cohort column mean (${imputed})`,
        });
      } else {
        finalRecord[col] = v;
      }
    }

    return finalRecord as unknown as StudentRaw;
  });

  if (students.length < 3) {
    warnings.push(
      'Dataset has fewer than 3 students; correlation and regression estimates should be interpreted with caution.',
    );
  }

  return {
    students,
    report: {
      valid: true,
      totalRowsRead: dataRows.length,
      validRowsOutput: students.length,
      duplicatesRemoved,
      rowsDropped,
      missingValuesImputed,
      outOfRangeClamped,
      changes,
      warnings,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function serializeStudentsToCsv(students: StudentRaw[]): string {
  const header = REQUIRED_COLUMNS.join(',');
  const lines = students.map((st) =>
    REQUIRED_COLUMNS.map((col) => escapeCsvCell(st[col])).join(','),
  );
  return [header, ...lines].join('\n');
}
