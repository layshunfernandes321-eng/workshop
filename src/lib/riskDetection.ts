import { getLabLabel, getSubjectLabel } from './analysis';
import {
  DEFAULT_LAB_CONFIG,
  LABS,
  LabAssessmentConfig,
  LabKey,
  PracticalSupportItem,
  StudentComputed,
  SUBJECTS,
  SubjectKey,
  SupportAssessment,
  SupportPriority,
  SupportThresholds,
} from './types';

export const DEFAULT_SUPPORT_THRESHOLDS: SupportThresholds = {
  marksThreshold: 40,
  attendanceThreshold: 75,
  declineThreshold: 3,
};

export function evaluateStudentSupport(
  student: StudentComputed,
  thresholds: SupportThresholds = DEFAULT_SUPPORT_THRESHOLDS,
  labConfig: LabAssessmentConfig = DEFAULT_LAB_CONFIG,
): SupportAssessment {
  const declineCut = thresholds.declineThreshold ?? 3;
  const academicConcern = student.overall_avg < thresholds.marksThreshold;
  const attendanceConcern = student.attendance < thresholds.attendanceThreshold;
  const decliningConcern = student.cie1_to_see_delta <= -declineCut;
  const labSupportNeeded =
    student.lab_avg_pct < labConfig.supportThresholdPct ||
    student.lab_attendance_avg < labConfig.labAttendanceThresholdPct ||
    student.low_labs.length > 0;

  const lowTheorySubjects: SubjectKey[] = SUBJECTS.filter(
    (s) => student.subjectAttendance[s.key].pct < thresholds.attendanceThreshold,
  ).map((s) => s.key);

  let priority: SupportPriority = 'On track';
  if (academicConcern && attendanceConcern) {
    priority = 'Higher priority for review';
  } else if (academicConcern) {
    priority = 'Academic review';
  } else if (attendanceConcern) {
    priority = 'Attendance support';
  } else if (decliningConcern) {
    priority = 'Declining performance';
  } else if (labSupportNeeded) {
    priority = 'Practical lab support';
  }

  const reasons: string[] = [];
  const suggestions: string[] = [];

  const attentionName = getSubjectLabel(student.attention_subject);
  const attentionScore = student.subjectAvgs[student.attention_subject];
  const strongestName = getSubjectLabel(student.strongest_subject);
  const strongestScore = student.subjectAvgs[student.strongest_subject];

  if (academicConcern) {
    reasons.push(
      `Theory overall average (${student.overall_avg.toFixed(1)}%) across CIE 1, CIE 2, and SEE is below the ${thresholds.marksThreshold}% review threshold.`,
    );
    suggestions.push(
      `Schedule a structured check-in focused on ${attentionName} (${attentionScore.toFixed(1)}%), pairing guided practice with foundational topic review.`,
    );
  }

  if (attendanceConcern) {
    reasons.push(
      `Theory attendance (${student.attendance.toFixed(1)}%, ${student.theory_present_count}/${student.theory_total_classes} classes) is below the ${thresholds.attendanceThreshold}% threshold.`,
    );
    suggestions.push(
      'Initiate a supportive attendance check-in to identify scheduling, commute, or engagement barriers and share missed class summaries.',
    );
  } else if (lowTheorySubjects.length > 0) {
    reasons.push(
      `Subject-level attendance dipped below ${thresholds.attendanceThreshold}% in ${lowTheorySubjects.map(getSubjectLabel).join(', ')}.`,
    );
  }

  if (decliningConcern) {
    reasons.push(
      `Theory progression declined by ${Math.abs(student.cie1_to_see_delta).toFixed(1)} pts from CIE 1 to SEE (internal shift ${student.cie1_to_cie2_delta >= 0 ? '+' : ''}${student.cie1_to_cie2_delta.toFixed(1)}, final exam shift ${student.cie2_to_see_delta >= 0 ? '+' : ''}${student.cie2_to_see_delta.toFixed(1)}).`,
    );
    if (!academicConcern) {
      suggestions.push(
        `Review CIE 2 and SEE answer scripts in ${attentionName} early to identify topic gaps without making predictive claims.`,
      );
    }
  } else if (student.cie2_to_see_delta <= -5.0 && !academicConcern) {
    reasons.push(
      `Final examination drop of ${Math.abs(student.cie2_to_see_delta).toFixed(1)} pts between CIE 2 and SEE despite steady internal marks.`,
    );
    suggestions.push(
      'Review comprehensive syllabus readiness and time allocation between CIE 2 and SEE.',
    );
  }

  if (labSupportNeeded) {
    const lowestLabName = getLabLabel(student.attention_lab);
    const lowestLabScore = student.labScores[student.attention_lab];
    reasons.push(
      `Practical lab indicator triggered: ${lowestLabName} marks (${lowestLabScore.pct.toFixed(1)}%) or lab attendance (${student.lab_attendance_avg.toFixed(1)}%) below configured practical threshold.`,
    );
    suggestions.push(
      `Offer guided hands-on lab practice and experiment check-ins in ${lowestLabName} (kept separate from theory marks).`,
    );
  }

  if (!academicConcern && !attendanceConcern && !decliningConcern && !labSupportNeeded) {
    if (student.cie1_to_see_delta >= 3.0) {
      suggestions.push(
        `Acknowledge steady upward progression (+${student.cie1_to_see_delta.toFixed(1)} pts from CIE 1 to SEE) and reinforce strong habits in ${strongestName}.`,
      );
    } else {
      suggestions.push(
        `Continue regular progress monitoring; ${strongestName} is a relative strength (${strongestScore.toFixed(1)}%).`,
      );
    }
  }

  return {
    student,
    priority,
    flagged: academicConcern || attendanceConcern || decliningConcern || labSupportNeeded,
    academicConcern,
    attendanceConcern,
    decliningConcern,
    labSupportNeeded,
    lowTheorySubjects,
    reasons,
    suggestions,
  };
}

export function evaluateCohortSupport(
  students: StudentComputed[],
  thresholds: SupportThresholds = DEFAULT_SUPPORT_THRESHOLDS,
  labConfig: LabAssessmentConfig = DEFAULT_LAB_CONFIG,
): {
  assessments: SupportAssessment[];
  flagged: SupportAssessment[];
  higherPriorityCount: number;
  academicOnlyCount: number;
  attendanceOnlyCount: number;
  decliningCount: number;
  labSupportCount: number;
} {
  const assessments = students.map((s) => evaluateStudentSupport(s, thresholds, labConfig));

  const priorityRank: Record<SupportPriority, number> = {
    'Higher priority for review': 0,
    'Academic review': 1,
    'Attendance support': 2,
    'Declining performance': 3,
    'Practical lab support': 4,
    'On track': 5,
  };

  const flagged = assessments
    .filter((a) => a.flagged)
    .sort((a, b) => {
      const rankDiff = priorityRank[a.priority] - priorityRank[b.priority];
      if (rankDiff !== 0) return rankDiff;
      return a.student.overall_avg - b.student.overall_avg;
    });

  return {
    assessments,
    flagged,
    higherPriorityCount: flagged.filter((f) => f.academicConcern && f.attendanceConcern).length,
    academicOnlyCount: flagged.filter((f) => f.academicConcern && !f.attendanceConcern).length,
    attendanceOnlyCount: flagged.filter((f) => !f.academicConcern && f.attendanceConcern).length,
    decliningCount: flagged.filter((f) => f.decliningConcern).length,
    labSupportCount: flagged.filter((f) => f.labSupportNeeded).length,
  };
}

export function evaluatePracticalLabSupport(
  students: StudentComputed[],
  labConfig: LabAssessmentConfig,
): PracticalSupportItem[] {
  const threshold = labConfig.supportThresholdPct;
  const labAttThreshold = labConfig.labAttendanceThresholdPct;

  return students
    .filter(
      (s) =>
        s.lab_avg_pct < threshold ||
        s.lab_attendance_avg < labAttThreshold ||
        s.low_labs.length > 0,
    )
    .map((student) => {
      const reasons: string[] = [];
      const lowLabAttendance: LabKey[] = [];

      if (student.lab_avg_pct < threshold) {
        reasons.push(
          `Overall practical lab average (${student.lab_avg_pct.toFixed(1)}%) is below the ${threshold}% practical threshold.`,
        );
      }
      if (student.lab_attendance_avg < labAttThreshold) {
        reasons.push(
          `Practical lab attendance (${student.lab_attendance_avg.toFixed(1)}%, ${student.lab_present_count}/${student.lab_total_sessions} sessions) is below ${labAttThreshold}%.`,
        );
      }

      for (const lab of LABS) {
        const sc = student.labScores[lab.key];
        const att = student.labAttendance[lab.key];
        if (sc.pct < threshold) {
          reasons.push(
            `${lab.label} score: ${sc.total.toFixed(1)} / ${sc.maxTotal} (${sc.pct.toFixed(1)}%).`,
          );
        }
        if (att.pct < labAttThreshold) {
          lowLabAttendance.push(lab.key);
          reasons.push(
            `${lab.label} attendance: ${att.pct.toFixed(1)}% (${att.present}/${att.total} sessions).`,
          );
        }
      }

      const lowestLab = student.attention_lab;
      const lowestScore = student.labScores[lowestLab];
      const weakComponent =
        lowestScore.continuous / labConfig.continuousMax < lowestScore.exam / labConfig.examMax
          ? labConfig.continuousLabel
          : labConfig.examLabel;

      const suggestion = `Provide guided hands-on lab hours in ${getLabLabel(lowestLab)} (${lowestScore.pct.toFixed(1)}%), focusing on ${weakComponent.toLowerCase()} execution and session attendance.`;

      return {
        student,
        lowestLab,
        lowLabs: student.low_labs.length > 0 ? student.low_labs : [lowestLab],
        lowLabAttendance,
        reasons,
        suggestion,
      };
    })
    .sort((a, b) => a.student.lab_avg_pct - b.student.lab_avg_pct);
}

export function getLabStatusSummary(student: StudentComputed, labConfig: LabAssessmentConfig): string {
  if (
    student.low_labs.length === 0 &&
    student.lab_avg_pct >= labConfig.supportThresholdPct &&
    student.lab_attendance_avg >= labConfig.labAttendanceThresholdPct
  ) {
    return 'All labs on track';
  }
  const names = (student.low_labs.length > 0 ? student.low_labs : [student.attention_lab]).map(
    (k) => LABS.find((l) => l.key === k)?.shortLabel ?? k,
  );
  return `Support needed: ${names.join(', ')}`;
}
