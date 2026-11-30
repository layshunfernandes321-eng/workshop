# Attendance MAX
### The hidden patterns behind student performance.

**Attendance MAX** is an academic performance intelligence lab built for PS2: AI-Powered Student Performance Analytics. It separates **Theory Performance** across seven subjects (evaluated strictly in **CIE 1 → CIE 2 → SEE** sequence) from **Practical Lab Performance** across three laboratory courses (**Python Lab**, **DSA Lab**, **DSD Lab**), delivering transparent statistical metrics, interactive Plotly visualizations, configurable support indicators, and optional Gemini-powered analytical briefs.

---

## Problem Statement

Teachers and academic coordinators routinely maintain student marks and attendance logs across written examinations and practical labs, yet struggle to trace internal-to-final progression (**CIE 1 → CIE 2 → SEE**), compare hands-on laboratory aptitude separately from written theory exams, surface students who may benefit from early academic or practical support, and interpret attendance–performance relationships without misreading correlation as causation.

## Academic Structure

### 1. Theory Subjects (CIE 1 → CIE 2 → SEE, 0–100 scale)
Every student record tracks three sequential theory examinations per subject (21 examination columns, max total `2,100` marks):

1. **DSD — Digital System Design** (`dsd_cie1`, `dsd_cie2`, `dsd_see`)
2. **DSA — Data System Analysis** (`dsa_cie1`, `dsa_cie2`, `dsa_see`)
3. **Computer Organisation** (`computer_organisation_cie1`, `computer_organisation_cie2`, `computer_organisation_see`)
4. **Mathematics** (`mathematics_cie1`, `mathematics_cie2`, `mathematics_see`)
5. **Python** (`python_cie1`, `python_cie2`, `python_see`)
6. **Software Engineering** (`software_engineering_cie1`, `software_engineering_cie2`, `software_engineering_see`)
7. **UHV — Universal Human Values** (`uhv_cie1`, `uhv_cie2`, `uhv_see`)

### 2. Practical Labs (Separate Category, Configurable Pattern)
Practical labs are tracked independently from theory examinations (9 practical columns covering 2 configurable score components plus separate lab attendance; default pattern `50 Continuous + 50 Practical Exam = 100`, 20 sessions/lab):

1. **Python Lab** (`python_lab_continuous`, `python_lab_exam`, `python_lab_attendance`)
2. **DSA Lab** (`dsa_lab_continuous`, `dsa_lab_exam`, `dsa_lab_attendance`)
3. **DSD Lab** (`dsd_lab_continuous`, `dsd_lab_exam`, `dsd_lab_attendance`)

### 3. Attendance Structure (Theory vs. Practical Separation)
Attendance is tracked across **13 dedicated columns**: overall theory attendance (`attendance`), term window trend (`att_cie1`, `att_cie2`, `att_see`), 7 subject-wise attendance columns (`<subject>_attendance`, 40 classes/subject), and 3 separate lab-wise attendance columns (`<lab>_attendance`, 20 sessions/lab).

Practical lab marks and lab attendance are never merged into theory exams or theory attendance unless an educator explicitly enables the optional weighted combined marks index in the Lab Performance configuration panel.

## Features

- **Attendance MAX Overview**: Editorial broadsheet summarizing cohort theory central tendency, dispersion, 7-subject averages, 3-lab overview, CIE 1 → CIE 2 → SEE progression, and support priorities.
- **Attendance Analytics**: Dedicated view with attendance by theory subject (7 courses), attendance by practical lab (3 labs), term attendance trend (`CIE 1 → CIE 2 → SEE` windows), overlaid theory vs. lab attendance distributions, exact present/absent session counts, configurable minimum attendance threshold, and low-attendance warnings.
- **Performance Map (Student Constellation)**: Interactive Plotly scatter chart (`Attendance %` vs. Theory overall, any of the 7 theory subjects, or any of the 3 practical labs) with regression fit, support threshold crosshairs, and click-to-inspect focus.
- **Examination Trajectory (CIE 1 → CIE 2 → SEE)**: Grouped `CIE 1 vs. CIE 2 vs. SEE` subject bar comparison and progression line charts tracking internal (`CIE 1 → CIE 2`), final (`CIE 2 → SEE`), and overall (`CIE 1 → SEE`) progression without unsupported causal or predictive claims.
- **Lab Performance**: Dedicated workspace featuring lab-wise overview charts, distribution box plots & histograms, configurable lab marking & lab attendance thresholds with dynamic max-mark validation, individual student lab profiles, lab-vs-theory comparisons, and practical support detection.
- **Student Investigation**: Searchable directory and visual student dossier with complete CIE 1 / CIE 2 / SEE breakdown and subject attendance for all 7 subjects, separate 3-lab profile & lab attendance table, progression deltas, and support guidance.
- **The Mathematics Lab**: Interactive formula proofs and live computations (Mean, Population vs. Sample Variance, Standard Deviation, Median across theory & lab variables, 9×9 Pearson Correlation Heatmap, and OLS Simple Linear Regression).
- **Support Radar**: Configurable theory marks (`< 40%`), theory attendance (`< 75%`), declining progression (`≤ -3 pts`), and practical lab thresholds covering all 5 non-diagnostic support indicators (`Higher priority for review`, `Academic review`, `Attendance support`, `Declining performance`, `Practical lab support`) with explicit trigger reasons.
- **Insight Studio**: On-demand Gemini (`gemini-4-hydrogen` with automatic `gemini-3.1-flash-lite` fallback) analytical briefs covering theory progression, attendance analytics, and practical labs from strictly aggregated metrics (zero student PII), paired with an offline local analytical engine that works without an API key.
- **Data Workspace**: RFC-4180 43-column CSV validator/cleaner, change audit log, sample messy CSV tester, and cleaned CSV export.
- **Theme System**: Persistent **Light**, **Dark**, and **System** themes synchronized across UI surfaces and Plotly visualizations.

## Technical Architecture Note

- **Dataset Generation (`scripts/generate_dataset.py`)**: Deterministic Python 3.11 standard library generator (`SEED = 42`) producing `data/student_performance.csv` (40 records × 43 columns). See `DATASET_DOCUMENTATION.md` for full column specifications.
- **Live Analytical Engine (`src/lib/analysis.ts`, `src/lib/dataLoader.ts`, `src/lib/riskDetection.ts`)**: Exact client-side TypeScript statistical, validation, regression, and support-screening modules (container environment provides Python 3.11 stdlib without third-party `numpy`/`pandas`).
- **Backend Server (`server.ts`)**: Express server serving the Vite SPA and server-side `/api/default-dataset` and `/api/insights` endpoints (keeping `GEMINI_API_KEY` strictly server-side).

## Setup & Running Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure optional Gemini API key**:
   Copy `.env.example` to `.env` (or configure `GEMINI_API_KEY` in environment secrets). If unset, Insight Studio runs smoothly using the built-in local analytical engine.
3. **Regenerate synthetic dataset (optional)**:
   ```bash
   python3 scripts/generate_dataset.py
   ```
4. **Run the application** (port `3000`):
   ```bash
   npm run dev
   ```
5. **Run unit tests, lint & build**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
