#!/usr/bin/env python3
"""
Deterministic synthetic student dataset generator for Attendance MAX.
Uses Python 3.11 standard library with fixed seed (42) to produce 40 realistic records:
- Theory attendance across 7 subjects (40 classes/subject) & 3 exam windows (CIE 1, CIE 2, SEE)
- Practical lab attendance across 3 labs (20 sessions/lab), kept separate from theory attendance
- 7 Theory Subjects across 3 examinations in strict order: CIE 1 -> CIE 2 -> SEE (0-100)
- 3 Practical Labs (Python Lab, DSA Lab, DSD Lab) with separate continuous & exam marks (0-50 each)
"""

import csv
import os
import random

SEED = 42
THEORY_CLASSES_PER_SUBJECT = 40
LAB_SESSIONS_PER_COURSE = 20

FIRST_NAMES = [
    "Aarav", "Ananya", "Vivaan", "Diya", "Aditya", "Ishita", "Rohan", "Meera",
    "Kabir", "Sanya", "Nikhil", "Kavya", "Arjun", "Priya", "Siddharth", "Nisha",
    "Dev", "Tanvi", "Karan", "Rhea", "Varun", "Pooja", "Harsh", "Sneha",
    "Pranav", "Nandini", "Yash", "Shreya", "Gaurav", "Aditi", "Manav", "Ritika",
    "Tarun", "Simran", "Rahul", "Aishwarya", "Kunal", "Bhavna", "Deepak", "Neha",
]

LAST_NAMES = [
    "Sharma", "Verma", "Nair", "Patel", "Iyer", "Mehta", "Reddy", "Kulkarni",
    "Deshmukh", "Gupta", "Menon", "Rao", "Joshi", "Bose", "Kapoor", "Choudhary",
    "Malhotra", "Sinha", "Banerjee", "Agarwal", "Pillai", "Kaur", "Saxena", "Bhat",
    "Chatterjee", "Pandey", "Trivedi", "Kamble", "Sethi", "Tiwari", "Rastogi", "Ghosh",
    "Shetty", "Desai", "Mittal", "Srivastava", "Khosla", "Bajaj", "Narang", "Chawla",
]

SUBJECT_PREFIXES = [
    "dsd",                    # DSD — Digital System Design
    "dsa",                    # DSA — Data System Analysis
    "computer_organisation",  # Computer Organisation
    "mathematics",            # Mathematics
    "python",                 # Python
    "software_engineering",   # Software Engineering
    "uhv",                    # UHV — Universal Human Values
]

LAB_PREFIXES = [
    "python_lab",             # Python Lab
    "dsa_lab",                # DSA Lab
    "dsd_lab",                # DSD Lab
]

SUBJECT_CLASS_BIAS = {
    "dsd": -2.5,
    "dsa": -1.5,
    "computer_organisation": -3.0,
    "mathematics": -2.0,
    "python": 4.0,
    "software_engineering": 2.5,
    "uhv": 6.5,
}

SUBJECT_ATTENDANCE_BIAS = {
    "dsd": -1.5,
    "dsa": 0.5,
    "computer_organisation": -2.0,
    "mathematics": -1.0,
    "python": 2.5,
    "software_engineering": 1.5,
    "uhv": 3.0,
}

LAB_CLASS_BIAS = {
    "python_lab": 5.5,
    "dsa_lab": 1.0,
    "dsd_lab": -0.5,
}

LAB_ATTENDANCE_BIAS = {
    "python_lab": 3.5,
    "dsa_lab": 1.0,
    "dsd_lab": 0.0,
}


def clamp_score(value: float, max_val: float = 100.0) -> float:
    return round(max(0.0, min(max_val, value)), 1)


def pct_from_sessions(target_pct: float, total_sessions: int) -> float:
    attended = int(round(max(0.0, min(100.0, target_pct)) / 100.0 * total_sessions))
    attended = max(0, min(total_sessions, attended))
    return round((attended / total_sessions) * 100.0, 1)


def generate_students(n: int = 40):
    rng = random.Random(SEED)
    students = []

    archetypes = (
        ["strong"] * 10
        + ["moderate"] * 10
        + ["improving"] * 7
        + ["declining"] * 6
        + ["support"] * 7
    )
    rng.shuffle(archetypes)

    for idx in range(n):
        student_id = f"STU-{1001 + idx}"
        first = FIRST_NAMES[idx].capitalize()
        last = LAST_NAMES[idx]
        name = f"{first} {last}"
        kind = archetypes[idx]

        if kind == "strong":
            att_target = rng.uniform(86.0, 99.0)
            att_trend = rng.uniform(-1.0, 2.0)
            base = rng.uniform(75.0, 89.0)
            internal_shift = rng.uniform(-1.5, 3.0)
            see_shift = rng.uniform(-2.0, 3.5)
            practical_bias = rng.uniform(4.0, 11.0)
            lab_att_offset = rng.uniform(0.0, 5.0)
        elif kind == "moderate":
            att_target = rng.uniform(76.0, 91.0)
            att_trend = rng.uniform(-2.5, 2.5)
            base = rng.uniform(54.0, 71.0)
            internal_shift = rng.uniform(-2.5, 3.0)
            see_shift = rng.uniform(-3.5, 3.0)
            practical_bias = rng.uniform(-1.0, 9.0)
            lab_att_offset = rng.uniform(-3.0, 6.0)
        elif kind == "improving":
            att_target = rng.uniform(75.0, 93.0)
            att_trend = rng.uniform(3.0, 7.0)
            base = rng.uniform(44.0, 59.0)
            internal_shift = rng.uniform(3.5, 6.5)
            see_shift = rng.uniform(4.0, 7.5)
            practical_bias = rng.uniform(2.0, 10.0)
            lab_att_offset = rng.uniform(1.0, 7.0)
        elif kind == "declining":
            att_target = rng.uniform(63.0, 82.0)
            att_trend = rng.uniform(-7.0, -3.0)
            base = rng.uniform(63.0, 79.0)
            internal_shift = rng.uniform(-5.5, -2.0)
            see_shift = rng.uniform(-7.0, -3.0)
            practical_bias = rng.uniform(-6.0, 4.0)
            lab_att_offset = rng.uniform(-5.0, 4.0)
        else:  # support
            if idx % 3 == 0:
                att_target = rng.uniform(68.0, 82.0)
                base = rng.uniform(25.0, 38.0)
            else:
                att_target = rng.uniform(50.0, 71.0)
                base = rng.uniform(26.0, 44.0)
            att_trend = rng.uniform(-5.0, 1.5)
            internal_shift = rng.uniform(-3.0, 2.0)
            see_shift = rng.uniform(-3.5, 2.5)
            practical_bias = rng.uniform(-4.0, 8.0)
            lab_att_offset = rng.uniform(-4.0, 7.0)

        # Subject-wise attendance % (from integer attended out of 40 classes)
        subj_att = {}
        for subj in SUBJECT_PREFIXES:
            subj_att[subj] = pct_from_sessions(
                att_target + SUBJECT_ATTENDANCE_BIAS[subj] + rng.gauss(0, 4.0),
                THEORY_CLASSES_PER_SUBJECT,
            )

        overall_theory_attendance = round(sum(subj_att.values()) / len(SUBJECT_PREFIXES), 1)

        # Period-wise theory attendance trends (CIE 1 window -> CIE 2 window -> SEE window)
        att_cie1 = clamp_score(overall_theory_attendance - att_trend * 0.5 + rng.gauss(0, 1.8))
        att_cie2 = clamp_score(overall_theory_attendance + rng.gauss(0, 1.8))
        att_see = clamp_score(overall_theory_attendance + att_trend * 0.5 + rng.gauss(0, 1.8))

        # Lab-wise attendance % (from integer attended out of 20 sessions), separate from theory
        lab_att = {}
        for lab in LAB_PREFIXES:
            lab_att[lab] = pct_from_sessions(
                att_target + lab_att_offset + LAB_ATTENDANCE_BIAS[lab] + rng.gauss(0, 5.0),
                LAB_SESSIONS_PER_COURSE,
            )

        systems_aptitude = rng.gauss(0, 4.5)
        software_aptitude = rng.gauss(0, 4.5)
        quant_aptitude = rng.gauss(0, 4.5)
        hands_on_aptitude = rng.gauss(0, 6.0)

        subject_offsets = {
            "dsd": SUBJECT_CLASS_BIAS["dsd"] + 0.6 * systems_aptitude + 0.4 * quant_aptitude + rng.uniform(-4.0, 4.0),
            "dsa": SUBJECT_CLASS_BIAS["dsa"] + 0.6 * software_aptitude + 0.4 * quant_aptitude + rng.uniform(-4.0, 4.0),
            "computer_organisation": SUBJECT_CLASS_BIAS["computer_organisation"] + 0.8 * systems_aptitude + rng.uniform(-4.0, 4.0),
            "mathematics": SUBJECT_CLASS_BIAS["mathematics"] + 0.85 * quant_aptitude + rng.uniform(-4.5, 4.5),
            "python": SUBJECT_CLASS_BIAS["python"] + 0.8 * software_aptitude + rng.uniform(-4.0, 4.0),
            "software_engineering": SUBJECT_CLASS_BIAS["software_engineering"] + 0.7 * software_aptitude + rng.uniform(-4.5, 4.5),
            "uhv": SUBJECT_CLASS_BIAS["uhv"] + rng.uniform(-6.0, 6.0),
        }

        record = {
            "student_id": student_id,
            "name": name,
            "attendance": overall_theory_attendance,
            "att_cie1": att_cie1,
            "att_cie2": att_cie2,
            "att_see": att_see,
        }

        for subj in SUBJECT_PREFIXES:
            offset = subject_offsets[subj]
            cie1 = clamp_score(base + offset + rng.gauss(0, 3.0), 100.0)
            cie2 = clamp_score(base + offset + internal_shift + rng.gauss(0, 3.0), 100.0)
            see = clamp_score(base + offset + internal_shift + see_shift + rng.gauss(0, 3.8), 100.0)
            record[f"{subj}_cie1"] = cie1
            record[f"{subj}_cie2"] = cie2
            record[f"{subj}_see"] = see
            record[f"{subj}_attendance"] = subj_att[subj]

        lab_pct_bases = {
            "python_lab": base + LAB_CLASS_BIAS["python_lab"] + practical_bias + 0.55 * software_aptitude + hands_on_aptitude,
            "dsa_lab": base + LAB_CLASS_BIAS["dsa_lab"] + practical_bias + 0.5 * software_aptitude + 0.25 * quant_aptitude + hands_on_aptitude,
            "dsd_lab": base + LAB_CLASS_BIAS["dsd_lab"] + practical_bias + 0.55 * systems_aptitude + hands_on_aptitude,
        }

        for lab in LAB_PREFIXES:
            lab_pct = lab_pct_bases[lab]
            cont_pct = lab_pct + (lab_att[lab] - 78.0) * 0.16 + rng.gauss(0, 4.5)
            exam_pct = lab_pct + see_shift * 0.35 + rng.gauss(0, 5.5)
            record[f"{lab}_continuous"] = clamp_score(cont_pct * 0.5, 50.0)
            record[f"{lab}_exam"] = clamp_score(exam_pct * 0.5, 50.0)
            record[f"{lab}_attendance"] = lab_att[lab]

        students.append(record)

    return students


def main():
    os.makedirs("data", exist_ok=True)
    out_path = os.path.join("data", "student_performance.csv")
    rows = generate_students(40)
    fieldnames = ["student_id", "name", "attendance", "att_cie1", "att_cie2", "att_see"]
    for subj in SUBJECT_PREFIXES:
        fieldnames.extend([
            f"{subj}_cie1",
            f"{subj}_cie2",
            f"{subj}_see",
            f"{subj}_attendance",
        ])
    for lab in LAB_PREFIXES:
        fieldnames.extend([
            f"{lab}_continuous",
            f"{lab}_exam",
            f"{lab}_attendance",
        ])

    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated {len(rows)} student records with {len(fieldnames)} columns at {out_path}")


if __name__ == "__main__":
    main()
