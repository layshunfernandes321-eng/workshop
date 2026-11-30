# MATHEMATICAL FORMULATION — Attendance MAX

This document specifies the exact mathematical definitions, category separations, inputs, outputs, and interpretive boundaries implemented in `src/lib/analysis.ts`, `src/lib/dataLoader.ts`, and `src/lib/riskDetection.ts`.

---

## 1. Notation & Variables

Let $N$ be the number of valid students in the active cohort after CSV validation ($N = 40$ in the default synthetic dataset).

### Theory Category (7 Subjects × 3 Examinations)
Let $\mathcal{K} = \{1, \dots, 7\}$ index the seven theory subjects (`dsd`, `dsa`, `computer_organisation`, `mathematics`, `python`, `software_engineering`, `uhv`), and let $e \in \{\text{CIE1}, \text{CIE2}, \text{SEE}\}$ denote the strict examination sequence:
- $X_{i,k,e} \in [0, 100]$: Mark obtained by student $i$ in subject $k$ on examination $e$.

### Theory Attendance & Period Trends
- $A_i \in [0, 100]$: Overall theory attendance percentage (`attendance`).
- $A_{i,\text{CIE1}}, A_{i,\text{CIE2}}, A_{i,\text{SEE}} \in [0, 100]$: Term attendance percentages across the CIE 1, CIE 2, and SEE windows (`att_cie1`, `att_cie2`, `att_see`).
- $A_{i,k}^{\text{subj}} \in [0, 100]$: Subject-wise theory attendance percentage across $N_{\text{cls}} = 40$ scheduled classes per subject.

### Practical Lab Category (3 Labs × 2 Configurable Components + Separate Lab Attendance)
Let $\mathcal{L} = \{\text{Python Lab}, \text{DSA Lab}, \text{DSD Lab}\}$ index the three practical labs, kept strictly separate from theory examinations and theory attendance:
- $C_{i,\ell} \in [0, M_{\text{cont}}]$: Continuous practical evaluation score (default $M_{\text{cont}} = 50$).
- $E_{i,\ell} \in [0, M_{\text{exam}}]$: Practical examination score (default $M_{\text{exam}} = 50$).
- $A_{i,\ell}^{\text{lab}} \in [0, 100]$: Lab-wise attendance percentage across $N_{\text{lab}} = 20$ practical sessions per lab.

---

## 2. Per-Student Derived Quantities

### Theory Marks Metrics
- **Subject Average** (for each $k \in \{1, \dots, 7\}$):
  $$\bar{S}_{i,k} = \frac{X_{i,k,\text{CIE1}} + X_{i,k,\text{CIE2}} + X_{i,k,\text{SEE}}}{3}$$
- **Examination-Stage Averages**:
  $$P_{i,\text{CIE1}} = \frac{1}{7}\sum_{k=1}^{7} X_{i,k,\text{CIE1}}, \quad P_{i,\text{CIE2}} = \frac{1}{7}\sum_{k=1}^{7} X_{i,k,\text{CIE2}}, \quad P_{i,\text{SEE}} = \frac{1}{7}\sum_{k=1}^{7} X_{i,k,\text{SEE}}$$
- **Theory Total Marks & Overall Theory Average**:
  $$T_i = \sum_{k=1}^{7}(X_{i,k,\text{CIE1}} + X_{i,k,\text{CIE2}} + X_{i,k,\text{SEE}}) \quad (\text{max } 2100)$$
  $$Y_i = \frac{1}{7}\sum_{k=1}^{7} \bar{S}_{i,k} = \frac{T_i}{21}$$
- **Examination Progression Deltas**:
  - **Internal Progression ($\text{CIE 1} \to \text{CIE 2}$)**: $\Delta_{i,1\to 2} = P_{i,\text{CIE2}} - P_{i,\text{CIE1}}$
  - **Final Exam Progression ($\text{CIE 2} \to \text{SEE}$)**: $\Delta_{i,2\to \text{SEE}} = P_{i,\text{SEE}} - P_{i,\text{CIE2}}$
  - **Overall Progression ($\text{CIE 1} \to \text{SEE}$)**: $\Delta_{i,1\to \text{SEE}} = P_{i,\text{SEE}} - P_{i,\text{CIE1}}$
  - Classified as `Improving` if $\Delta_{i,1\to\text{SEE}} \ge 3.0$, `Declining` if $\Delta_{i,1\to\text{SEE}} \le -3.0$, and `Steady` otherwise.

### Session Attendance Metrics (Theory & Practical Lab Kept Separate)
- **Theory Present / Absent Counts**:
  $$p_{i,k}^{\text{th}} = \operatorname{round}\!\left(\frac{A_{i,k}^{\text{subj}}}{100} \cdot N_{\text{cls}}\right), \quad a_{i,k}^{\text{th}} = N_{\text{cls}} - p_{i,k}^{\text{th}}, \quad P_i^{\text{th}} = \sum_{k=1}^{7} p_{i,k}^{\text{th}}, \quad A_i^{\text{th}} = 280 - P_i^{\text{th}}$$
- **Term Attendance Trend Delta**: $\Delta A_i = A_{i,\text{SEE}} - A_{i,\text{CIE1}}$
- **Separate Lab Attendance & Session Counts**:
  $$p_{i,\ell}^{\text{lab}} = \operatorname{round}\!\left(\frac{A_{i,\ell}^{\text{lab}}}{100} \cdot N_{\text{lab}}\right), \quad a_{i,\ell}^{\text{lab}} = N_{\text{lab}} - p_{i,\ell}^{\text{lab}}, \quad \bar{A}_i^{\text{lab}} = \frac{1}{3}\sum_{\ell \in \mathcal{L}} A_{i,\ell}^{\text{lab}}$$

### Practical Lab Marks Metrics (Separated from Theory)
Given configured component maxima $M_{\text{cont}}$ and $M_{\text{exam}}$ ($M_{\text{lab}} = M_{\text{cont}} + M_{\text{exam}}$):
- **Per-Lab Percentage**:
  $$L_{i,\ell} = \frac{C_{i,\ell} + E_{i,\ell}}{M_{\text{cont}} + M_{\text{exam}}} \times 100$$
- **Overall Practical Lab Average**:
  $$\bar{L}_i = \frac{1}{3}\sum_{\ell \in \mathcal{L}} L_{i,\ell}$$
- **Strict Separation Rule**: Practical lab scores never enter $Y_i$ or $T_i$. An optional combined index $Z_i = w_{\text{th}} Y_i + (1 - w_{\text{th}})\bar{L}_i$ is computed only when explicitly enabled by the user.

---

## 3. Cohort Descriptive Statistics

For any cohort vector $X = (x_1, \dots, x_N)$ (applied to $Y_i$, $A_i$, $A_{i,k}^{\text{subj}}$, $A_{i,\ell}^{\text{lab}}$, $\bar{S}_{i,k}$, $P_{i,e}$, $\bar{L}_i$, and $L_{i,\ell}$):
- **Arithmetic Mean**: $\mu = \frac{1}{N}\sum_{i=1}^{N} x_i$
- **Population Variance**: $\sigma^2 = \frac{1}{N}\sum_{i=1}^{N}(x_i - \mu)^2$
- **Sample Variance**: $s^2 = \frac{1}{N-1}\sum_{i=1}^{N}(x_i - \mu)^2 \quad (N > 1)$
- **Standard Deviation**: $\sigma = \sqrt{\sigma^2}$
- **Median**: Middle sorted value (or average of middle two for even $N$)

---

## 4. Correlation & Simple Linear Regression

- **Pearson Correlation ($r$)**:
  $$r_{XY} = \frac{\sum_{i=1}^{N}(x_i - \bar{x})(y_i - \bar{y})}{\sqrt{\sum_{i=1}^{N}(x_i - \bar{x})^2 \cdot \sum_{i=1}^{N}(y_i - \bar{y})^2}}$$
  Computed across the $9 \times 9$ theory matrix (`Attendance`, `Overall Theory`, 7 subjects) and separately across the 3 practical labs and paired theory subjects (`Python Lab ↔ Python`, `DSA Lab ↔ DSA`, `DSD Lab ↔ DSD`).
- **Simple Linear Regression (OLS)**:
  $$\hat{y}_i = m x_i + c, \quad m = \frac{\sum (x_i - \bar{x})(y_i - \bar{y})}{\sum (x_i - \bar{x})^2}, \quad c = \bar{y} - m\bar{x}, \quad R^2 = 1 - \frac{SS_{\text{res}}}{SS_{\text{tot}}}$$
  Quantifies linear co-movement only and does not establish causation.

---

## 5. Non-Diagnostic Support Screening Rules

Every flagged indicator records explicit trigger reasons across five dimensions:
1. **Higher priority for review**: Both $Y_i < \tau_{\text{marks}}$ (default $40\%$) and $A_i < \tau_{\text{att}}$ (default $75\%$).
2. **Academic review**: $Y_i < \tau_{\text{marks}}$ only.
3. **Attendance support**: $A_i < \tau_{\text{att}}$ only (with subject-level attendance dip notices when $A_{i,k}^{\text{subj}} < \tau_{\text{att}}$).
4. **Declining performance**: $\Delta_{i,1\to\text{SEE}} \le -\tau_{\text{decline}}$ (default $\tau_{\text{decline}} = 3$ pts).
5. **Practical lab support**: $\bar{L}_i < \tau_{\text{lab}}$ (default $50\%$), $\bar{A}_i^{\text{lab}} < \tau_{\text{lab-att}}$ (default $75\%$), or any individual lab $L_{i,\ell} < \tau_{\text{lab}}$ or $A_{i,\ell}^{\text{lab}} < \tau_{\text{lab-att}}$.
