"""SQL-based analytics queries executed directly against normalized MySQL tables."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import pandas as pd

from app.db import get_db_connection


def _normalize_row(row: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for k, v in row.items():
        if hasattr(v, "__float__") and not isinstance(v, (int, float, bool)):
            out[k] = float(v)
        else:
            out[k] = v
    return out


def _normalize_rows(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [_normalize_row(r) for r in rows]


def _build_placement_insights(
    overall: Dict[str, Any],
    avg_cgpa_by_status: List[Dict[str, Any]],
    by_cgpa_band: List[Dict[str, Any]],
    by_work_experience: List[Dict[str, Any]],
    by_specialization: List[Dict[str, Any]],
    by_employability_band: List[Dict[str, Any]],
    placement_correlations: List[Dict[str, Any]],
    internships_available: bool,
    internships_rows: List[Dict[str, Any]],
    tech_available: bool,
    comm_available: bool,
) -> List[Dict[str, str]]:
    """Generate objective, data-backed observations distinguishing correlation from causation."""
    insights: List[Dict[str, str]] = []

    # 1. Academic scores / CGPA observation
    placed_row = next((r for r in avg_cgpa_by_status if r["placement_status"] == "Placed"), None)
    not_placed_row = next((r for r in avg_cgpa_by_status if r["placement_status"] == "Not Placed"), None)
    if placed_row and not_placed_row and by_cgpa_band:
        top_band = max(by_cgpa_band, key=lambda b: b["placement_percentage"])
        low_band = min(by_cgpa_band, key=lambda b: b["placement_percentage"])
        insights.append(
            {
                "id": "cgpa-academics",
                "factor": "CGPA & Academic Scores",
                "title": "Higher academic score groups show higher placement rates",
                "observation": (
                    f"Placed students have an average CGPA of {placed_row['avg_cgpa']} compared with "
                    f"{not_placed_row['avg_cgpa']} for non-placed students. Placement rate ranges from "
                    f"{low_band['placement_percentage']}% in the {low_band['cgpa_band']} CGPA group to "
                    f"{top_band['placement_percentage']}% in the {top_band['cgpa_band']} group."
                ),
                "caveat": "Statistical association in this cohort; academic scores alone do not guarantee placement.",
            }
        )

    # 2. Work experience / Internships observation
    workex_yes = next((w for w in by_work_experience if w["work_experience"] == "Yes"), None)
    workex_no = next((w for w in by_work_experience if w["work_experience"] == "No"), None)
    if workex_yes and workex_no:
        diff = round(workex_yes["placement_percentage"] - workex_no["placement_percentage"], 2)
        direction = "higher" if diff > 0 else ("lower" if diff < 0 else "identical")
        insights.append(
            {
                "id": "work-experience",
                "factor": "Work Experience",
                "title": f"Work experience is associated with a {direction} placement rate",
                "observation": (
                    f"Students with prior work experience show a {workex_yes['placement_percentage']}% placement rate "
                    f"({workex_yes['placed_count']}/{workex_yes['total_students']}), compared with "
                    f"{workex_no['placement_percentage']}% ({workex_no['placed_count']}/{workex_no['total_students']}) "
                    f"among students without work experience."
                ),
                "caveat": "Correlation observed in historical records; other factors such as specialization or interview readiness may co-vary.",
            }
        )

    if internships_available and len(internships_rows) >= 2:
        top_int = max(internships_rows, key=lambda r: r["placement_percentage"])
        low_int = min(internships_rows, key=lambda r: r["placement_percentage"])
        insights.append(
            {
                "id": "internships",
                "factor": "Internships",
                "title": "Internship counts vary across placement outcomes",
                "observation": (
                    f"Students with '{top_int['band_label']}' show a {top_int['placement_percentage']}% placement rate, "
                    f"compared with {low_int['placement_percentage']}% for '{low_int['band_label']}'."
                ),
                "caveat": "Association observed across uploaded records; does not establish direct causation.",
            }
        )

    # 3. Specialization observation
    if len(by_specialization) >= 2:
        top_spec = max(by_specialization, key=lambda s: s["placement_percentage"])
        low_spec = min(by_specialization, key=lambda s: s["placement_percentage"])
        spec_gap = round(top_spec["placement_percentage"] - low_spec["placement_percentage"], 2)
        insights.append(
            {
                "id": "specialization",
                "factor": "Specialization",
                "title": (
                    f"{top_spec['specialization']} shows a higher placement rate than {low_spec['specialization']}"
                    if spec_gap >= 1.0
                    else "Placement rates are similar across specializations"
                ),
                "observation": (
                    f"{top_spec['specialization']} records a {top_spec['placement_percentage']}% placement rate "
                    f"({top_spec['placed_count']}/{top_spec['total_students']}), while {low_spec['specialization']} "
                    f"records {low_spec['placement_percentage']}% ({low_spec['placed_count']}/{low_spec['total_students']})."
                ),
                "caveat": "Differences may reflect hiring demand or cohort composition rather than specialization alone.",
            }
        )

    # 4. Employability test & strongest linear correlate
    etest_corr = next((c for c in placement_correlations if c["factor"] == "E-Test %"), None)
    if by_employability_band:
        top_e = max(by_employability_band, key=lambda b: b["placement_percentage"])
        low_e = min(by_employability_band, key=lambda b: b["placement_percentage"])
        corr_str = f" (Pearson r = {etest_corr['correlation']})" if etest_corr else ""
        insights.append(
            {
                "id": "employability",
                "factor": "Employability Test",
                "title": "Employability test scores show modest or group-specific variation",
                "observation": (
                    f"Placement rates across employability test bands range from {low_e['placement_percentage']}% "
                    f"({low_e['test_band']}) to {top_e['placement_percentage']}% ({top_e['test_band']}){corr_str}."
                ),
                "caveat": "Correlation (r) captures linear association only and does not imply causation.",
            }
        )

    # 5. Missing optional fields notice
    missing_fields = []
    if not internships_available:
        missing_fields.append("Internships Count")
    if not tech_available:
        missing_fields.append("Technical Skills Score")
    if not comm_available:
        missing_fields.append("Communication Skills Score")
    if missing_fields:
        insights.append(
            {
                "id": "unavailable-fields",
                "factor": "Dataset Coverage",
                "title": "Some optional skill metrics are unavailable in the uploaded dataset",
                "observation": (
                    f"The current dataset does not contain values for: {', '.join(missing_fields)}. "
                    f"These variables are displayed as unavailable rather than synthesized."
                ),
                "caveat": "Upload a CSV containing these columns in Data Management to enable their analysis.",
            }
        )

    return insights


def get_placement_analytics() -> Dict[str, Any]:
    """Execute SQL queries 1-5 for placement outcomes across the MySQL database."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        # 1. Overall placement percentage & salary headline metrics
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS highest_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa
            FROM students s
            INNER JOIN placement_details pd ON pd.student_id = s.id
            LEFT JOIN salary_details sd ON sd.placement_id = pd.id
            """
        )
        overall_raw = cursor.fetchone() or {}
        overall = _normalize_row(overall_raw)
        has_data = (overall.get("total_students") or 0) > 0

        if not has_data:
            return {
                "has_data": False,
                "overall": {
                    "total_students": 0,
                    "placed_count": 0,
                    "not_placed_count": 0,
                    "placement_percentage": 0.0,
                    "avg_salary_lpa": 0.0,
                    "highest_salary_lpa": 0.0,
                    "min_salary_lpa": 0.0,
                },
                "avg_cgpa_by_status": [],
                "by_cgpa_band": [],
                "by_academic_performance": [],
                "by_work_experience": [],
                "by_specialization": [],
                "by_employability_band": [],
                "optional_factors": {
                    "internships": {"available": False, "rows": []},
                    "technical_skills": {"available": False, "rows": []},
                    "communication_skills": {"available": False, "rows": []},
                },
                "correlation_matrix": {"labels": [], "matrix": [], "placement_correlations": []},
                "key_insights": [],
            }

        # 2. Average CGPA (and academic percentages) of placed vs non-placed students
        cursor.execute(
            """
            SELECT
                pd.placement_status,
                COUNT(*) AS student_count,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
                ROUND(AVG(ap.degree_percentage), 2) AS avg_degree_percentage,
                ROUND(AVG(ap.ssc_percentage), 2) AS avg_ssc_percentage,
                ROUND(AVG(ap.hsc_percentage), 2) AS avg_hsc_percentage,
                ROUND(AVG(ap.mba_percentage), 2) AS avg_mba_percentage
            FROM placement_details pd
            INNER JOIN academic_performance ap ON ap.student_id = pd.student_id
            GROUP BY pd.placement_status
            ORDER BY pd.placement_status ASC
            """
        )
        avg_cgpa_by_status = _normalize_rows(cursor.fetchall())

        # 3. Placement percentage based on academic performance bands
        cursor.execute(
            """
            SELECT
                CASE
                    WHEN ap.degree_percentage < 60 THEN 'Below 60%'
                    WHEN ap.degree_percentage < 70 THEN '60% - 69.9%'
                    WHEN ap.degree_percentage < 80 THEN '70% - 79.9%'
                    ELSE '80%+'
                END AS performance_band,
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa
            FROM academic_performance ap
            INNER JOIN placement_details pd ON pd.student_id = ap.student_id
            GROUP BY performance_band
            ORDER BY MIN(ap.degree_percentage) ASC
            """
        )
        by_academic_performance = _normalize_rows(cursor.fetchall())

        # 3b. Placement percentage based on CGPA bands
        cursor.execute(
            """
            SELECT
                CASE
                    WHEN ap.cgpa < 6.0 THEN 'Below 6.0'
                    WHEN ap.cgpa < 7.0 THEN '6.0 - 6.99'
                    WHEN ap.cgpa < 8.0 THEN '7.0 - 7.99'
                    ELSE '8.0+'
                END AS cgpa_band,
                CASE
                    WHEN ap.cgpa < 6.0 THEN 1
                    WHEN ap.cgpa < 7.0 THEN 2
                    WHEN ap.cgpa < 8.0 THEN 3
                    ELSE 4
                END AS band_order,
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage
            FROM academic_performance ap
            INNER JOIN placement_details pd ON pd.student_id = ap.student_id
            GROUP BY cgpa_band, band_order
            ORDER BY band_order ASC
            """
        )
        by_cgpa_band = _normalize_rows(cursor.fetchall())

        # 4. Placement percentage based on work experience
        cursor.execute(
            """
            SELECT
                sk.work_experience,
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa
            FROM skills sk
            INNER JOIN placement_details pd ON pd.student_id = sk.student_id
            LEFT JOIN salary_details sd ON sd.placement_id = pd.id
            GROUP BY sk.work_experience
            ORDER BY sk.work_experience DESC
            """
        )
        by_work_experience = _normalize_rows(cursor.fetchall())

        # 5. Placement percentage based on specialization
        cursor.execute(
            """
            SELECT
                s.specialization,
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa
            FROM students s
            INNER JOIN placement_details pd ON pd.student_id = s.id
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            GROUP BY s.specialization
            ORDER BY placement_percentage DESC, total_students DESC
            """
        )
        by_specialization = _normalize_rows(cursor.fetchall())

        # Employability test band vs placement percentage
        cursor.execute(
            """
            SELECT
                CASE
                    WHEN sk.employability_test_percentage < 60 THEN 'Below 60%'
                    WHEN sk.employability_test_percentage < 75 THEN '60% - 74.9%'
                    WHEN sk.employability_test_percentage < 90 THEN '75% - 89.9%'
                    ELSE '90%+'
                END AS test_band,
                CASE
                    WHEN sk.employability_test_percentage < 60 THEN 1
                    WHEN sk.employability_test_percentage < 75 THEN 2
                    WHEN sk.employability_test_percentage < 90 THEN 3
                    ELSE 4
                END AS band_order,
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    2
                ) AS placement_percentage
            FROM skills sk
            INNER JOIN placement_details pd ON pd.student_id = sk.student_id
            GROUP BY test_band, band_order
            ORDER BY band_order ASC
            """
        )
        by_employability_band = _normalize_rows(cursor.fetchall())

        # Check availability of optional fields (internships, technical_skills, communication_skills)
        cursor.execute(
            """
            SELECT
                COUNT(internships_count) AS internships_cnt,
                COUNT(technical_skills_score) AS tech_cnt,
                COUNT(communication_skills_score) AS comm_cnt
            FROM skills
            """
        )
        avail = cursor.fetchone() or {}

        internships_rows: List[Dict[str, Any]] = []
        internships_available = int(avail.get("internships_cnt") or 0) > 0
        if internships_available:
            cursor.execute(
                """
                SELECT
                    CASE
                        WHEN sk.internships_count = 0 THEN '0 Internships'
                        WHEN sk.internships_count = 1 THEN '1 Internship'
                        WHEN sk.internships_count = 2 THEN '2 Internships'
                        ELSE '3+ Internships'
                    END AS band_label,
                    CASE
                        WHEN sk.internships_count = 0 THEN 1
                        WHEN sk.internships_count = 1 THEN 2
                        WHEN sk.internships_count = 2 THEN 3
                        ELSE 4
                    END AS band_order,
                    COUNT(*) AS total_students,
                    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                    SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                    ROUND(
                        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                        / NULLIF(COUNT(*), 0),
                        2
                    ) AS placement_percentage
                FROM skills sk
                INNER JOIN placement_details pd ON pd.student_id = sk.student_id
                WHERE sk.internships_count IS NOT NULL
                GROUP BY band_label, band_order
                ORDER BY band_order ASC
                """
            )
            internships_rows = _normalize_rows(cursor.fetchall())

        def _query_skill_band(column_name: str) -> List[Dict[str, Any]]:
            cursor.execute(
                f"""
                SELECT
                    CASE
                        WHEN sk.{column_name} < 60 THEN 'Below 60'
                        WHEN sk.{column_name} < 75 THEN '60 - 74.9'
                        WHEN sk.{column_name} < 90 THEN '75 - 89.9'
                        ELSE '90+'
                    END AS score_band,
                    CASE
                        WHEN sk.{column_name} < 60 THEN 1
                        WHEN sk.{column_name} < 75 THEN 2
                        WHEN sk.{column_name} < 90 THEN 3
                        ELSE 4
                    END AS band_order,
                    COUNT(*) AS total_students,
                    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                    SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
                    ROUND(
                        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                        / NULLIF(COUNT(*), 0),
                        2
                    ) AS placement_percentage
                FROM skills sk
                INNER JOIN placement_details pd ON pd.student_id = sk.student_id
                WHERE sk.{column_name} IS NOT NULL
                GROUP BY score_band, band_order
                ORDER BY band_order ASC
                """
            )
            return _normalize_rows(cursor.fetchall())

        tech_available = int(avail.get("tech_cnt") or 0) > 0
        tech_rows = _query_skill_band("technical_skills_score") if tech_available else []

        comm_available = int(avail.get("comm_cnt") or 0) > 0
        comm_rows = _query_skill_band("communication_skills_score") if comm_available else []

        # Correlation matrix across available numeric & binary variables in MySQL
        cursor.execute(
            """
            SELECT
                CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END AS placed_binary,
                ap.cgpa,
                ap.ssc_percentage,
                ap.hsc_percentage,
                ap.degree_percentage,
                ap.mba_percentage,
                sk.employability_test_percentage,
                CASE WHEN sk.work_experience = 'Yes' THEN 1 ELSE 0 END AS workex_binary,
                sk.internships_count,
                sk.technical_skills_score,
                sk.communication_skills_score
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            INNER JOIN skills sk ON sk.student_id = s.id
            INNER JOIN placement_details pd ON pd.student_id = s.id
            """
        )
        corr_df = pd.DataFrame(_normalize_rows(cursor.fetchall()))
        label_map = {
            "placed_binary": "Placed",
            "cgpa": "CGPA",
            "degree_percentage": "Degree %",
            "ssc_percentage": "SSC %",
            "hsc_percentage": "HSC %",
            "mba_percentage": "MBA %",
            "employability_test_percentage": "E-Test %",
            "workex_binary": "Work Exp.",
            "internships_count": "Internships",
            "technical_skills_score": "Tech Skills",
            "communication_skills_score": "Comm. Skills",
        }
        active_cols = [
            col
            for col in label_map
            if col in corr_df.columns
            and corr_df[col].notna().sum() > 2
            and float(corr_df[col].std(ddof=0) or 0) > 0
        ]

        correlation_labels = [label_map[c] for c in active_cols]
        correlation_matrix_values: List[List[float]] = []
        placement_correlations: List[Dict[str, Any]] = []

        if active_cols:
            corr = corr_df[active_cols].corr(method="pearson").fillna(0.0)
            for c_row in active_cols:
                correlation_matrix_values.append(
                    [round(float(corr.loc[c_row, c_col]), 2) for c_col in active_cols]
                )
            if "placed_binary" in active_cols:
                placement_correlations = sorted(
                    [
                        {
                            "factor": label_map[col],
                            "correlation": round(float(corr.loc["placed_binary", col]), 3),
                        }
                        for col in active_cols
                        if col != "placed_binary"
                    ],
                    key=lambda item: abs(item["correlation"]),
                    reverse=True,
                )

        # Generate evidence-based Key Placement Insights strictly from computed records
        key_insights = _build_placement_insights(
            overall=overall,
            avg_cgpa_by_status=avg_cgpa_by_status,
            by_cgpa_band=by_cgpa_band,
            by_work_experience=by_work_experience,
            by_specialization=by_specialization,
            by_employability_band=by_employability_band,
            placement_correlations=placement_correlations,
            internships_available=internships_available,
            internships_rows=internships_rows,
            tech_available=tech_available,
            comm_available=comm_available,
        )

        return {
            "has_data": True,
            "overall": overall,
            "avg_cgpa_by_status": avg_cgpa_by_status,
            "by_cgpa_band": by_cgpa_band,
            "by_academic_performance": by_academic_performance,
            "by_work_experience": by_work_experience,
            "by_specialization": by_specialization,
            "by_employability_band": by_employability_band,
            "optional_factors": {
                "internships": {
                    "available": internships_available,
                    "rows": internships_rows,
                },
                "technical_skills": {
                    "available": tech_available,
                    "rows": tech_rows,
                },
                "communication_skills": {
                    "available": comm_available,
                    "rows": comm_rows,
                },
            },
            "correlation_matrix": {
                "labels": correlation_labels,
                "matrix": correlation_matrix_values,
                "placement_correlations": placement_correlations,
            },
            "key_insights": key_insights,
        }
    finally:
        cursor.close()
        conn.close()


def _compute_median(sorted_values: List[float]) -> Optional[float]:
    n = len(sorted_values)
    if n == 0:
        return None
    mid = n // 2
    if n % 2 == 1:
        return round(float(sorted_values[mid]), 2)
    return round(float((sorted_values[mid - 1] + sorted_values[mid]) / 2.0), 2)


def _build_salary_insights(
    summary: Dict[str, Any],
    excluded: Dict[str, int],
    by_specialization: List[Dict[str, Any]],
    academic_bands: List[Dict[str, Any]],
    workex_available: bool,
    salary_by_workex: List[Dict[str, Any]],
    degree_salary_corr: Optional[float],
) -> List[Dict[str, str]]:
    """Generate objective salary observations strictly from actual MySQL records."""
    insights: List[Dict[str, str]] = []

    avg_lpa = summary.get("avg_salary_lpa")
    med_lpa = summary.get("median_salary_lpa")
    min_lpa = summary.get("min_salary_lpa")
    max_lpa = summary.get("max_salary_lpa")

    if avg_lpa is not None and med_lpa is not None:
        spread_note = (
            "Mean and median salaries are closely aligned, indicating balanced offer distribution."
            if abs(avg_lpa - med_lpa) <= 0.15
            else (
                "Average salary exceeds median salary, indicating upper-tier offers pull the mean upward."
                if avg_lpa > med_lpa
                else "Median salary exceeds average salary, indicating clustering toward the upper half of offers."
            )
        )
        insights.append(
            {
                "id": "central-tendency",
                "topic": "Distribution & Spread",
                "title": f"Placed offers span {min_lpa} to {max_lpa} LPA (Median: {med_lpa} LPA)",
                "observation": (
                    f"Across {summary.get('placed_with_salary', 0)} placed students with valid salary records, "
                    f"the mean package is {avg_lpa} LPA and the median is {med_lpa} LPA. {spread_note}"
                ),
            }
        )

    if len(by_specialization) >= 2:
        top_spec = max(by_specialization, key=lambda r: r["avg_salary_lpa"])
        low_spec = min(by_specialization, key=lambda r: r["avg_salary_lpa"])
        insights.append(
            {
                "id": "spec-salary",
                "topic": "Specialization",
                "title": f"{top_spec['specialization']} records the highest average salary ({top_spec['avg_salary_lpa']} LPA)",
                "observation": (
                    f"Placed graduates in {top_spec['specialization']} average {top_spec['avg_salary_lpa']} LPA "
                    f"(median {top_spec.get('median_salary_lpa', '—')} LPA), compared with {low_spec['avg_salary_lpa']} LPA "
                    f"in {low_spec['specialization']}."
                ),
            }
        )

    if len(academic_bands) >= 2:
        top_acad = max(academic_bands, key=lambda r: r["avg_salary_lpa"])
        low_acad = min(academic_bands, key=lambda r: r["avg_salary_lpa"])
        corr_text = (
            f" (Pearson r = {degree_salary_corr} between degree % and salary)"
            if degree_salary_corr is not None
            else ""
        )
        insights.append(
            {
                "id": "academic-salary",
                "topic": "Academic Scores",
                "title": "Salary averages vary across academic performance tiers",
                "observation": (
                    f"Placed students in the '{top_acad['academic_band']}' tier average {top_acad['avg_salary_lpa']} LPA, "
                    f"compared with {low_acad['avg_salary_lpa']} LPA in '{low_acad['academic_band']}'{corr_text}."
                ),
            }
        )

    if workex_available and len(salary_by_workex) >= 2:
        yes_row = next((w for w in salary_by_workex if w["work_experience"] == "Yes"), None)
        no_row = next((w for w in salary_by_workex if w["work_experience"] == "No"), None)
        if yes_row and no_row:
            diff = round(yes_row["avg_salary_lpa"] - no_row["avg_salary_lpa"], 2)
            insights.append(
                {
                    "id": "workex-salary",
                    "topic": "Work Experience",
                    "title": (
                        f"Placed students with work experience average {abs(diff)} LPA higher packages"
                        if diff > 0
                        else "Work experience shows modest or no salary premium in this selection"
                    ),
                    "observation": (
                        f"Placed students with work experience ('Yes') average {yes_row['avg_salary_lpa']} LPA "
                        f"(median {yes_row.get('median_salary_lpa', '—')} LPA), versus {no_row['avg_salary_lpa']} LPA "
                        f"for those without work experience ('No')."
                    ),
                }
            )

    insights.append(
        {
            "id": "data-hygiene",
            "topic": "Exclusion & Data Hygiene",
            "title": "Non-placed and missing-salary records excluded cleanly",
            "observation": (
                f"Excluded {excluded.get('non_placed_excluded', 0)} non-placed student(s) and "
                f"{excluded.get('placed_missing_salary_excluded', 0)} placed student(s) without valid salary entries "
                f"from all mean, median, minimum, and maximum salary computations."
            ),
        }
    )

    return insights


def get_salary_analytics(
    specialization: str = "",
    work_experience: str = "",
    academic_band: str = "",
    gender: str = "",
) -> Dict[str, Any]:
    """Execute SQL salary queries across placed students in MySQL with optional filters."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        # Global counts & filter options + exclusion audit
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_total,
                SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS non_placed_total,
                SUM(
                    CASE
                        WHEN pd.placement_status = 'Placed'
                             AND (sd.salary_package_lpa IS NULL OR sd.salary_package_lpa <= 0)
                        THEN 1 ELSE 0
                    END
                ) AS placed_missing_salary,
                SUM(
                    CASE
                        WHEN pd.placement_status = 'Placed'
                             AND sd.salary_package_lpa IS NOT NULL
                             AND sd.salary_package_lpa > 0
                        THEN 1 ELSE 0
                    END
                ) AS placed_with_valid_salary
            FROM students s
            INNER JOIN placement_details pd ON pd.student_id = s.id
            LEFT JOIN salary_details sd ON sd.placement_id = pd.id
            """
        )
        global_counts = _normalize_row(cursor.fetchone() or {})
        has_any_placed_salary = (global_counts.get("placed_with_valid_salary") or 0) > 0

        cursor.execute(
            """
            SELECT DISTINCT s.specialization
            FROM students s
            INNER JOIN placement_details pd ON pd.student_id = s.id
            WHERE pd.placement_status = 'Placed'
            ORDER BY s.specialization ASC
            """
        )
        specializations = [r["specialization"] for r in cursor.fetchall()]

        cursor.execute(
            """
            SELECT DISTINCT s.gender
            FROM students s
            INNER JOIN placement_details pd ON pd.student_id = s.id
            WHERE pd.placement_status = 'Placed'
              AND s.gender IS NOT NULL AND s.gender <> '' AND s.gender <> 'Unknown'
            ORDER BY s.gender ASC
            """
        )
        genders = [r["gender"] for r in cursor.fetchall()]

        excluded = {
            "non_placed_excluded": int(global_counts.get("non_placed_total") or 0),
            "placed_missing_salary_excluded": int(global_counts.get("placed_missing_salary") or 0),
        }

        if not has_any_placed_salary:
            return {
                "has_data": False,
                "has_filtered_data": False,
                "filter_options": {
                    "specializations": specializations,
                    "genders": genders,
                },
                "excluded": excluded,
                "summary": {
                    "placed_with_salary": 0,
                    "avg_salary_lpa": 0.0,
                    "median_salary_lpa": 0.0,
                    "min_salary_lpa": 0.0,
                    "max_salary_lpa": 0.0,
                    "avg_salary_inr": 0.0,
                    "median_salary_inr": 0.0,
                    "max_salary_inr": 0.0,
                    "min_salary_inr": 0.0,
                },
                "by_specialization": [],
                "salary_brackets": [],
                "placed_comparison": {
                    "top_offers": [],
                    "entry_offers": [],
                    "by_work_experience": [],
                    "by_gender": [],
                },
                "work_experience_analysis": {"available": False, "rows": []},
                "academic_vs_salary_bands": [],
                "academic_vs_salary_points": [],
                "salary_insights": [],
            }

        # Build filter WHERE clause (always excluding non-placed & null/<=0 salaries)
        where_clauses = [
            "pd.placement_status = 'Placed'",
            "sd.salary_package_lpa IS NOT NULL",
            "sd.salary_package_lpa > 0",
        ]
        params: List[Any] = []

        if specialization and specialization != "All":
            where_clauses.append("s.specialization = %s")
            params.append(specialization)
        if work_experience and work_experience != "All":
            where_clauses.append("sk.work_experience = %s")
            params.append(work_experience)
        if gender and gender != "All":
            where_clauses.append("s.gender = %s")
            params.append(gender)
        if academic_band and academic_band != "All":
            if academic_band == "Below 60%":
                where_clauses.append("ap.degree_percentage < 60")
            elif academic_band == "60% - 69.9%":
                where_clauses.append("ap.degree_percentage >= 60 AND ap.degree_percentage < 70")
            elif academic_band == "70% - 79.9%":
                where_clauses.append("ap.degree_percentage >= 70 AND ap.degree_percentage < 80")
            elif academic_band == "80%+":
                where_clauses.append("ap.degree_percentage >= 80")

        where_sql = f"WHERE {' AND '.join(where_clauses)}"
        base_joins = """
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            INNER JOIN skills sk ON sk.student_id = s.id
            INNER JOIN placement_details pd ON pd.student_id = s.id
            INNER JOIN salary_details sd ON sd.placement_id = pd.id
        """

        # 1, 3, 4. Average, Highest, Lowest salary via SQL
        cursor.execute(
            f"""
            SELECT
                COUNT(*) AS placed_with_salary,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa,
                ROUND(AVG(sd.salary), 0) AS avg_salary_inr,
                ROUND(MIN(sd.salary), 0) AS min_salary_inr,
                ROUND(MAX(sd.salary), 0) AS max_salary_inr
            {base_joins}
            {where_sql}
            """,
            params,
        )
        summary = _normalize_row(cursor.fetchone() or {})
        filtered_count = int(summary.get("placed_with_salary") or 0)

        if filtered_count == 0:
            return {
                "has_data": True,
                "has_filtered_data": False,
                "filter_options": {
                    "specializations": specializations,
                    "genders": genders,
                },
                "excluded": excluded,
                "summary": {
                    "placed_with_salary": 0,
                    "avg_salary_lpa": 0.0,
                    "median_salary_lpa": 0.0,
                    "min_salary_lpa": 0.0,
                    "max_salary_lpa": 0.0,
                    "avg_salary_inr": 0.0,
                    "median_salary_inr": 0.0,
                    "max_salary_inr": 0.0,
                    "min_salary_inr": 0.0,
                },
                "by_specialization": [],
                "salary_brackets": [],
                "placed_comparison": {
                    "top_offers": [],
                    "entry_offers": [],
                    "by_work_experience": [],
                    "by_gender": [],
                },
                "work_experience_analysis": {"available": False, "rows": []},
                "academic_vs_salary_bands": [],
                "academic_vs_salary_points": [],
                "salary_insights": [],
            }

        # 2. Exact Median Salary from sorted MySQL salary rows
        cursor.execute(
            f"""
            SELECT sd.salary_package_lpa, sd.salary
            {base_joins}
            {where_sql}
            ORDER BY sd.salary_package_lpa ASC
            """,
            params,
        )
        sorted_sal_rows = _normalize_rows(cursor.fetchall())
        sorted_lpa = [float(r["salary_package_lpa"]) for r in sorted_sal_rows]
        sorted_inr = [float(r["salary"]) for r in sorted_sal_rows if r.get("salary") is not None]
        summary["median_salary_lpa"] = _compute_median(sorted_lpa) or 0.0
        summary["median_salary_inr"] = (
            round(_compute_median(sorted_inr) or 0.0, 0) if sorted_inr else 0.0
        )

        # 6. Average & Median salary by specialization
        cursor.execute(
            f"""
            SELECT
                s.specialization,
                COUNT(*) AS placed_students,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa,
                ROUND(AVG(sd.salary), 0) AS avg_salary_inr
            {base_joins}
            {where_sql}
            GROUP BY s.specialization
            ORDER BY avg_salary_lpa DESC
            """,
            params,
        )
        by_specialization = _normalize_rows(cursor.fetchall())

        # Fetch per-specialization sorted LPA for exact median per group
        cursor.execute(
            f"""
            SELECT s.specialization, sd.salary_package_lpa
            {base_joins}
            {where_sql}
            ORDER BY s.specialization ASC, sd.salary_package_lpa ASC
            """,
            params,
        )
        spec_sal_map: Dict[str, List[float]] = {}
        for row in _normalize_rows(cursor.fetchall()):
            spec_sal_map.setdefault(row["specialization"], []).append(
                float(row["salary_package_lpa"])
            )
        for row in by_specialization:
            row["median_salary_lpa"] = _compute_median(
                spec_sal_map.get(row["specialization"], [])
            )

        # 5. Salary distribution brackets across placed students
        cursor.execute(
            f"""
            SELECT
                CASE
                    WHEN sd.salary_package_lpa < 2.5 THEN 'Under 2.5 LPA'
                    WHEN sd.salary_package_lpa < 3.0 THEN '2.5 - 2.99 LPA'
                    WHEN sd.salary_package_lpa < 3.5 THEN '3.0 - 3.49 LPA'
                    WHEN sd.salary_package_lpa < 4.0 THEN '3.5 - 3.99 LPA'
                    ELSE '4.0+ LPA'
                END AS salary_bracket,
                CASE
                    WHEN sd.salary_package_lpa < 2.5 THEN 1
                    WHEN sd.salary_package_lpa < 3.0 THEN 2
                    WHEN sd.salary_package_lpa < 3.5 THEN 3
                    WHEN sd.salary_package_lpa < 4.0 THEN 4
                    ELSE 5
                END AS bracket_order,
                COUNT(*) AS student_count,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
                ROUND(AVG(ap.degree_percentage), 2) AS avg_degree_percentage,
                ROUND(AVG(sk.employability_test_percentage), 2) AS avg_etest_percentage
            {base_joins}
            {where_sql}
            GROUP BY salary_bracket, bracket_order
            ORDER BY bracket_order ASC
            """,
            params,
        )
        salary_brackets = _normalize_rows(cursor.fetchall())

        # Top & Entry placed offers
        placed_base_select = f"""
            SELECT
                s.student_code,
                s.gender,
                s.specialization,
                ap.cgpa,
                ap.degree_percentage,
                ap.mba_percentage,
                sk.work_experience,
                sk.employability_test_percentage,
                sd.salary,
                sd.salary_package_lpa
            {base_joins}
            {where_sql}
        """
        cursor.execute(f"{placed_base_select} ORDER BY sd.salary_package_lpa DESC LIMIT 8", params)
        top_offers = _normalize_rows(cursor.fetchall())

        cursor.execute(f"{placed_base_select} ORDER BY sd.salary_package_lpa ASC LIMIT 8", params)
        entry_offers = _normalize_rows(cursor.fetchall())

        # 8. Salary comparison by work experience (check availability)
        cursor.execute(
            f"""
            SELECT
                sk.work_experience,
                COUNT(*) AS placed_students,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa
            {base_joins}
            {where_sql}
              AND sk.work_experience IS NOT NULL AND sk.work_experience <> ''
            GROUP BY sk.work_experience
            ORDER BY sk.work_experience DESC
            """,
            params,
        )
        salary_by_workex = _normalize_rows(cursor.fetchall())
        workex_available = len(salary_by_workex) > 0

        if workex_available:
            cursor.execute(
                f"""
                SELECT sk.work_experience, sd.salary_package_lpa
                {base_joins}
                {where_sql}
                  AND sk.work_experience IS NOT NULL AND sk.work_experience <> ''
                ORDER BY sk.work_experience ASC, sd.salary_package_lpa ASC
                """,
                params,
            )
            wx_sal_map: Dict[str, List[float]] = {}
            for row in _normalize_rows(cursor.fetchall()):
                wx_sal_map.setdefault(row["work_experience"], []).append(
                    float(row["salary_package_lpa"])
                )
            for row in salary_by_workex:
                row["median_salary_lpa"] = _compute_median(
                    wx_sal_map.get(row["work_experience"], [])
                )

        # Gender breakdown (if available)
        cursor.execute(
            f"""
            SELECT
                s.gender,
                COUNT(*) AS placed_students,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa
            {base_joins}
            {where_sql}
              AND s.gender IS NOT NULL AND s.gender <> '' AND s.gender <> 'Unknown'
            GROUP BY s.gender
            """,
            params,
        )
        salary_by_gender = _normalize_rows(cursor.fetchall())

        # 7. Salary comparison based on academic scores (grouped bands + scatter)
        cursor.execute(
            f"""
            SELECT
                CASE
                    WHEN ap.degree_percentage < 60 THEN 'Below 60%'
                    WHEN ap.degree_percentage < 70 THEN '60% - 69.9%'
                    WHEN ap.degree_percentage < 80 THEN '70% - 79.9%'
                    ELSE '80%+'
                END AS academic_band,
                CASE
                    WHEN ap.degree_percentage < 60 THEN 1
                    WHEN ap.degree_percentage < 70 THEN 2
                    WHEN ap.degree_percentage < 80 THEN 3
                    ELSE 4
                END AS band_order,
                COUNT(*) AS placed_students,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
                ROUND(AVG(ap.degree_percentage), 2) AS avg_degree_percentage,
                ROUND(AVG(ap.mba_percentage), 2) AS avg_mba_percentage,
                ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
                ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
                ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa
            {base_joins}
            {where_sql}
            GROUP BY academic_band, band_order
            ORDER BY band_order ASC
            """,
            params,
        )
        academic_vs_salary_bands = _normalize_rows(cursor.fetchall())

        cursor.execute(
            f"""
            SELECT
                s.student_code,
                s.specialization,
                ap.cgpa,
                ap.degree_percentage,
                ap.mba_percentage,
                ap.ssc_percentage,
                ap.hsc_percentage,
                sk.employability_test_percentage,
                sk.work_experience,
                sd.salary_package_lpa
            {base_joins}
            {where_sql}
            ORDER BY ap.degree_percentage ASC
            """,
            params,
        )
        academic_vs_salary_points = _normalize_rows(cursor.fetchall())

        degree_salary_corr: Optional[float] = None
        if len(academic_vs_salary_points) >= 3:
            pts_df = pd.DataFrame(academic_vs_salary_points)
            if pts_df["degree_percentage"].std(ddof=0) > 0 and pts_df["salary_package_lpa"].std(ddof=0) > 0:
                degree_salary_corr = round(
                    float(pts_df["degree_percentage"].corr(pts_df["salary_package_lpa"])),
                    3,
                )

        salary_insights = _build_salary_insights(
            summary=summary,
            excluded=excluded,
            by_specialization=by_specialization,
            academic_bands=academic_vs_salary_bands,
            workex_available=workex_available,
            salary_by_workex=salary_by_workex,
            degree_salary_corr=degree_salary_corr,
        )

        return {
            "has_data": True,
            "has_filtered_data": True,
            "filter_options": {
                "specializations": specializations,
                "genders": genders,
            },
            "excluded": excluded,
            "summary": summary,
            "by_specialization": by_specialization,
            "salary_brackets": salary_brackets,
            "placed_comparison": {
                "top_offers": top_offers,
                "entry_offers": entry_offers,
                "by_work_experience": salary_by_workex,
                "by_gender": salary_by_gender,
            },
            "work_experience_analysis": {
                "available": workex_available,
                "rows": salary_by_workex,
            },
            "academic_vs_salary_bands": academic_vs_salary_bands,
            "academic_vs_salary_points": academic_vs_salary_points,
            "degree_salary_correlation": degree_salary_corr,
            "salary_insights": salary_insights,
        }
    finally:
        cursor.close()
        conn.close()


def get_students_directory(
    search: str = "",
    specialization: str = "",
    status: str = "",
    work_experience: str = "",
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
    limit: int = 25,
    offset: int = 0,
) -> Dict[str, Any]:
    """Query joined student records, dynamic filtered distributions, and cohort averages from MySQL."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_students,
                ROUND(MIN(ap.degree_percentage), 1) AS min_degree_score,
                ROUND(MAX(ap.degree_percentage), 1) AS max_degree_score
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            """
        )
        global_meta = _normalize_row(cursor.fetchone() or {})
        has_data = (global_meta.get("total_students") or 0) > 0

        cursor.execute(
            "SELECT DISTINCT specialization FROM students ORDER BY specialization ASC"
        )
        specializations = [row["specialization"] for row in cursor.fetchall()]

        if not has_data:
            return {
                "has_data": False,
                "specializations": [],
                "score_bounds": {"min": 0, "max": 100},
                "cohort_summary": {
                    "total_students": 0,
                    "placed_count": 0,
                    "placement_rate": 0.0,
                    "mean_cgpa": 0.0,
                    "mean_degree_percentage": 0.0,
                    "mean_mba_percentage": 0.0,
                    "mean_etest_percentage": 0.0,
                    "workex_yes_percentage": 0.0,
                },
                "distributions": {
                    "academic_score": [],
                    "work_experience": [],
                    "specialization": [],
                    "employability": [],
                    "gender": [],
                    "placed_vs_not_placed_academics": [],
                },
                "filtered_total": 0,
                "students": [],
            }

        where_clauses: List[str] = []
        params: List[Any] = []

        if search:
            like = f"%{search}%"
            where_clauses.append(
                "(s.student_code LIKE %s OR s.specialization LIKE %s OR s.gender LIKE %s)"
            )
            params.extend([like, like, like])
        if specialization and specialization != "All":
            where_clauses.append("s.specialization = %s")
            params.append(specialization)
        if status and status != "All":
            where_clauses.append("pd.placement_status = %s")
            params.append(status)
        if work_experience and work_experience != "All":
            where_clauses.append("sk.work_experience = %s")
            params.append(work_experience)
        if min_score is not None:
            where_clauses.append("ap.degree_percentage >= %s")
            params.append(min_score)
        if max_score is not None:
            where_clauses.append("ap.degree_percentage <= %s")
            params.append(max_score)

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        base_joins = """
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            INNER JOIN skills sk ON sk.student_id = s.id
            INNER JOIN placement_details pd ON pd.student_id = s.id
            LEFT JOIN salary_details sd ON sd.placement_id = pd.id
        """

        # Filtered cohort summary
        cursor.execute(
            f"""
            SELECT
                COUNT(*) AS total_students,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_rate,
                ROUND(AVG(ap.cgpa), 2) AS mean_cgpa,
                ROUND(AVG(ap.degree_percentage), 2) AS mean_degree_percentage,
                ROUND(AVG(ap.mba_percentage), 2) AS mean_mba_percentage,
                ROUND(AVG(sk.employability_test_percentage), 2) AS mean_etest_percentage,
                ROUND(
                    100.0 * SUM(CASE WHEN sk.work_experience = 'Yes' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS workex_yes_percentage
            {base_joins}
            {where_sql}
            """,
            params,
        )
        cohort_summary = _normalize_row(cursor.fetchone() or {})
        filtered_total = int(cohort_summary.get("total_students") or 0)

        # 1. CGPA & Academic Score Distribution (filtered)
        cursor.execute(
            f"""
            SELECT
                CASE
                    WHEN ap.degree_percentage < 55 THEN '<55% (<5.5)'
                    WHEN ap.degree_percentage < 60 THEN '55-59% (5.5-5.9)'
                    WHEN ap.degree_percentage < 65 THEN '60-64% (6.0-6.4)'
                    WHEN ap.degree_percentage < 70 THEN '65-69% (6.5-6.9)'
                    WHEN ap.degree_percentage < 75 THEN '70-74% (7.0-7.4)'
                    WHEN ap.degree_percentage < 80 THEN '75-79% (7.5-7.9)'
                    WHEN ap.degree_percentage < 85 THEN '80-84% (8.0-8.4)'
                    ELSE '85%+ (8.5+)'
                END AS bin_label,
                CASE
                    WHEN ap.degree_percentage < 55 THEN 1
                    WHEN ap.degree_percentage < 60 THEN 2
                    WHEN ap.degree_percentage < 65 THEN 3
                    WHEN ap.degree_percentage < 70 THEN 4
                    WHEN ap.degree_percentage < 75 THEN 5
                    WHEN ap.degree_percentage < 80 THEN 6
                    WHEN ap.degree_percentage < 85 THEN 7
                    ELSE 8
                END AS bin_order,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa
            {base_joins}
            {where_sql}
            GROUP BY bin_label, bin_order
            ORDER BY bin_order ASC
            """,
            params,
        )
        academic_score_dist = _normalize_rows(cursor.fetchall())

        # 2. Work Experience Distribution (filtered)
        cursor.execute(
            f"""
            SELECT
                sk.work_experience AS category,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_rate
            {base_joins}
            {where_sql}
            GROUP BY sk.work_experience
            ORDER BY sk.work_experience DESC
            """,
            params,
        )
        work_experience_dist = _normalize_rows(cursor.fetchall())

        # 3. Specialization Distribution (filtered)
        cursor.execute(
            f"""
            SELECT
                s.specialization AS category,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_rate
            {base_joins}
            {where_sql}
            GROUP BY s.specialization
            ORDER BY student_count DESC
            """,
            params,
        )
        specialization_dist = _normalize_rows(cursor.fetchall())

        # 4. Employability Test Score Distribution (filtered)
        cursor.execute(
            f"""
            SELECT
                CASE
                    WHEN sk.employability_test_percentage < 60 THEN '<60%'
                    WHEN sk.employability_test_percentage < 70 THEN '60-69%'
                    WHEN sk.employability_test_percentage < 80 THEN '70-79%'
                    WHEN sk.employability_test_percentage < 90 THEN '80-89%'
                    ELSE '90%+'
                END AS bin_label,
                CASE
                    WHEN sk.employability_test_percentage < 60 THEN 1
                    WHEN sk.employability_test_percentage < 70 THEN 2
                    WHEN sk.employability_test_percentage < 80 THEN 3
                    WHEN sk.employability_test_percentage < 90 THEN 4
                    ELSE 5
                END AS bin_order,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_rate
            {base_joins}
            {where_sql}
            GROUP BY bin_label, bin_order
            ORDER BY bin_order ASC
            """,
            params,
        )
        employability_dist = _normalize_rows(cursor.fetchall())

        # 5. Gender Distribution (filtered, if available)
        cursor.execute(
            f"""
            SELECT
                s.gender AS category,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_rate
            {base_joins}
            {where_sql}
            GROUP BY s.gender
            ORDER BY student_count DESC
            """,
            params,
        )
        raw_gender_dist = _normalize_rows(cursor.fetchall())
        has_gender = any(
            row["category"] not in (None, "", "Unknown") for row in raw_gender_dist
        )
        gender_dist = raw_gender_dist if has_gender else []

        # 6. Comparison of Placed vs Non-Placed Students on Academic Performance (filtered)
        cursor.execute(
            f"""
            SELECT
                pd.placement_status,
                COUNT(*) AS student_count,
                ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
                ROUND(AVG(ap.ssc_percentage), 2) AS avg_ssc_percentage,
                ROUND(AVG(ap.hsc_percentage), 2) AS avg_hsc_percentage,
                ROUND(AVG(ap.degree_percentage), 2) AS avg_degree_percentage,
                ROUND(AVG(ap.mba_percentage), 2) AS avg_mba_percentage,
                ROUND(AVG(sk.employability_test_percentage), 2) AS avg_etest_percentage
            {base_joins}
            {where_sql}
            GROUP BY pd.placement_status
            ORDER BY pd.placement_status ASC
            """,
            params,
        )
        placed_vs_not_placed_academics = _normalize_rows(cursor.fetchall())

        # Paginated Student Records
        cursor.execute(
            f"""
            SELECT
                s.id,
                s.student_code,
                s.gender,
                s.specialization,
                s.degree_type,
                ap.ssc_percentage,
                ap.hsc_percentage,
                ap.degree_percentage,
                ap.mba_percentage,
                ap.cgpa,
                sk.work_experience,
                sk.work_experience_months,
                sk.employability_test_percentage,
                pd.placement_status,
                sd.salary,
                sd.salary_package_lpa
            {base_joins}
            {where_sql}
            ORDER BY s.id ASC
            LIMIT %s OFFSET %s
            """,
            [*params, limit, offset],
        )
        students = _normalize_rows(cursor.fetchall())

        return {
            "has_data": True,
            "specializations": specializations,
            "score_bounds": {
                "min": float(global_meta.get("min_degree_score") or 0),
                "max": float(global_meta.get("max_degree_score") or 100),
            },
            "cohort_summary": cohort_summary,
            "distributions": {
                "academic_score": academic_score_dist,
                "work_experience": work_experience_dist,
                "specialization": specialization_dist,
                "employability": employability_dist,
                "gender": gender_dist,
                "placed_vs_not_placed_academics": placed_vs_not_placed_academics,
            },
            "filtered_total": filtered_total,
            "students": students,
        }
    finally:
        cursor.close()
        conn.close()


def get_overview_dashboard_data() -> Dict[str, Any]:
    """Execute SQL queries specifically powering the Overview dashboard."""
    placement = get_placement_analytics()
    salary = get_salary_analytics()

    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        # Academic Performance Distribution Histogram (5% bins on degree_percentage)
        cursor.execute(
            """
            SELECT
                CASE
                    WHEN ap.degree_percentage < 55 THEN '<55%'
                    WHEN ap.degree_percentage < 60 THEN '55-59%'
                    WHEN ap.degree_percentage < 65 THEN '60-64%'
                    WHEN ap.degree_percentage < 70 THEN '65-69%'
                    WHEN ap.degree_percentage < 75 THEN '70-74%'
                    WHEN ap.degree_percentage < 80 THEN '75-79%'
                    WHEN ap.degree_percentage < 85 THEN '80-84%'
                    ELSE '85%+'
                END AS bin_label,
                CASE
                    WHEN ap.degree_percentage < 55 THEN 1
                    WHEN ap.degree_percentage < 60 THEN 2
                    WHEN ap.degree_percentage < 65 THEN 3
                    WHEN ap.degree_percentage < 70 THEN 4
                    WHEN ap.degree_percentage < 75 THEN 5
                    WHEN ap.degree_percentage < 80 THEN 6
                    WHEN ap.degree_percentage < 85 THEN 7
                    ELSE 8
                END AS bin_order,
                COUNT(*) AS student_count,
                SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
                ROUND(
                    100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END)
                    / NULLIF(COUNT(*), 0),
                    1
                ) AS placement_percentage
            FROM academic_performance ap
            INNER JOIN placement_details pd ON pd.student_id = ap.student_id
            GROUP BY bin_label, bin_order
            ORDER BY bin_order ASC
            """
        )
        academic_histogram = _normalize_rows(cursor.fetchall())

        # Recent Dataset Activity from dataset_uploads history
        cursor.execute(
            """
            SELECT
                id,
                filename,
                raw_row_count,
                processed_row_count,
                duplicate_count,
                columns_count,
                is_active,
                uploaded_at
            FROM dataset_uploads
            ORDER BY id DESC
            LIMIT 6
            """
        )
        activity_rows = cursor.fetchall()
        recent_activity: List[Dict[str, Any]] = []
        for row in activity_rows:
            recent_activity.append(
                {
                    "id": row["id"],
                    "filename": row["filename"],
                    "raw_row_count": int(row["raw_row_count"]),
                    "processed_row_count": int(row["processed_row_count"]),
                    "duplicate_count": int(row["duplicate_count"]),
                    "columns_count": int(row["columns_count"]),
                    "is_active": bool(row["is_active"]),
                    "uploaded_at": row["uploaded_at"].isoformat()
                    if row["uploaded_at"]
                    else None,
                }
            )

        overall = placement["overall"]
        placed_vs_not_placed = (
            [
                {"name": "Placed", "value": int(overall.get("placed_count") or 0)},
                {"name": "Not Placed", "value": int(overall.get("not_placed_count") or 0)},
            ]
            if placement["has_data"]
            else []
        )

        return {
            "has_data": placement["has_data"],
            "kpis": {
                "total_students": int(overall.get("total_students") or 0),
                "total_placed": int(overall.get("placed_count") or 0),
                "total_not_placed": int(overall.get("not_placed_count") or 0),
                "placement_percentage": float(overall.get("placement_percentage") or 0.0),
                "average_salary_lpa": float(overall.get("avg_salary_lpa") or 0.0),
                "highest_salary_lpa": float(overall.get("highest_salary_lpa") or 0.0),
            },
            "charts": {
                "placed_vs_not_placed": placed_vs_not_placed,
                "placement_by_specialization": placement["by_specialization"],
                "avg_salary_by_specialization": salary["by_specialization"],
                "academic_distribution_histogram": academic_histogram,
                "placement_trends_by_academic_scores": placement["by_academic_performance"],
            },
            "recent_activity": recent_activity,
        }
    finally:
        cursor.close()
        conn.close()


def get_full_analytics_summary() -> Dict[str, Any]:
    """Return combined SQL analytics for Overview and Reports dashboards."""
    placement = get_placement_analytics()
    salary = get_salary_analytics()
    students_meta = get_students_directory(limit=8, offset=0)

    return {
        "has_data": placement["has_data"],
        "placement": placement,
        "salary": salary,
        "cohort_summary": students_meta["cohort_summary"],
        "recent_students": students_meta["students"],
    }

