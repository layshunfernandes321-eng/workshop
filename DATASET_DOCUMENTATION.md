# DATASET DOCUMENTATION — Attendance MAX

This document describes the reproducible synthetic academic dataset (`data/student_performance.csv`), its deterministic generator (`scripts/generate_dataset.py`), schema specification across all **43 columns**, value constraints, and validation/cleaning rules.

---

## 1. Reproducibility & Generation

- **Generator Script**: `scripts/generate_dataset.py`
- **Runtime**: Python 3.11 standard library (`csv`, `os`, `random`)
- **Fixed Random Seed**: `SEED = 42` (`random.Random(42)`)
- **Cohort Size**: `40` student records (`STU-1001` through `STU-1040`)
- **Regeneration Command**:
  ```bash
  python3 scripts/generate_dataset.py
  ```

### Cohort Archetypes
To reflect realistic academic variation without manual cherry-picking, the shuffled cohort mixes five archetypes (`10` strong, `10` moderate, `7` improving, `6` declining, `7` support-priority) modulated by subject-level biases and latent quantitative, software, systems, and hands-on practical aptitudes.

---

## 2. Schema Specification (43 Columns)

### A. Identifiers & Term Theory Attendance (6 columns)
| Column | Type | Bounds | Description |
| --- | --- | --- | --- |
| `student_id` | `string` | Unique, non-empty | Anonymized student identifier (`STU-1001`–`STU-1040`) |
| `name` | `string` | Non-empty | Student display name |
| `attendance` | `float` | `0–100` (%) | Overall theory attendance percentage across the 7 theory subjects |
| `att_cie1` | `float` | `0–100` (%) | Theory attendance during the CIE 1 examination window |
| `att_cie2` | `float` | `0–100` (%) | Theory attendance during the CIE 2 examination window |
| `att_see` | `float` | `0–100` (%) | Theory attendance during the SEE examination window |

### B. Seven Theory Subjects × (CIE 1, CIE 2, SEE, Subject Attendance) (28 columns)
Each theory subject has 4 columns (`_cie1`, `_cie2`, `_see` marks out of `100`, and `_attendance` % derived from integer attendance across `40` scheduled classes/subject):

| Subject | Prefix | Marks Columns (`0–100`) | Attendance Column (`0–100%`) |
| --- | --- | --- | --- |
| DSD — Digital System Design | `dsd` | `dsd_cie1`, `dsd_cie2`, `dsd_see` | `dsd_attendance` |
| DSA — Data System Analysis | `dsa` | `dsa_cie1`, `dsa_cie2`, `dsa_see` | `dsa_attendance` |
| Computer Organisation | `computer_organisation` | `computer_organisation_cie1`, `computer_organisation_cie2`, `computer_organisation_see` | `computer_organisation_attendance` |
| Mathematics | `mathematics` | `mathematics_cie1`, `mathematics_cie2`, `mathematics_see` | `mathematics_attendance` |
| Python | `python` | `python_cie1`, `python_cie2`, `python_see` | `python_attendance` |
| Software Engineering | `software_engineering` | `software_engineering_cie1`, `software_engineering_cie2`, `software_engineering_see` | `software_engineering_attendance` |
| UHV — Universal Human Values | `uhv` | `uhv_cie1`, `uhv_cie2`, `uhv_see` | `uhv_attendance` |

### C. Three Separate Practical Labs × (Continuous, Practical Exam, Lab Attendance) (9 columns)
Practical labs are tracked strictly separately from theory marks and theory attendance. Default maximum marks are `50` Continuous + `50` Practical Exam (`0–100%` lab attendance derived from integer attendance across `20` sessions/lab), and both max-mark bounds are dynamically configurable in the UI (`src/lib/dataLoader.ts`):

| Practical Lab | Prefix | Marks Columns (Default `0–50`) | Lab Attendance (`0–100%`) |
| --- | --- | --- | --- |
| Python Lab | `python_lab` | `python_lab_continuous`, `python_lab_exam` | `python_lab_attendance` |
| DSA Lab | `dsa_lab` | `dsa_lab_continuous`, `dsa_lab_exam` | `dsa_lab_attendance` |
| DSD Lab | `dsd_lab` | `dsd_lab_continuous`, `dsd_lab_exam` | `dsd_lab_attendance` |

---

## 3. CSV Validation & Cleaning Pipeline (`src/lib/dataLoader.ts`)

1. **Header Verification**: All `43` required columns must be present (case-insensitive header matching). Missing columns trigger a structured validation error while preserving the previously active valid dataset.
2. **Identity & Deduplication**: Rows missing both `student_id` and `name` are dropped. Rows missing one identifier receive deterministic placeholders. Duplicate `student_id` rows keep the first occurrence and log removals.
3. **Range Clamping**:
   - Theory marks, overall/period attendance, subject attendance, and lab attendance are clamped to `[0, 100]`.
   - Lab continuous and practical exam marks are clamped to `[0, labConfig.continuousMax]` and `[0, labConfig.examMax]`.
4. **Missing/Non-Numeric Imputation**: Blank, `NA`, `null`, `-`, or non-numeric cells are imputed using the cohort column mean (rounded to 1 decimal place) and recorded in the Cleaning Change Log.
5. **Auditability**: Every cleaning operation returns a `CleaningReport` detailing `totalRowsRead`, `validRowsOutput`, `duplicatesRemoved`, `rowsDropped`, `missingValuesImputed`, `outOfRangeClamped`, and row-level `changes`.
