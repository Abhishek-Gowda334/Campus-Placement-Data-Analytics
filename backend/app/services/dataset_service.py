"""MySQL persistence and retrieval service across normalized placement tables."""

from __future__ import annotations

import json
import math
from typing import Any, Dict, List

import pandas as pd

from app.db import get_db_connection


def _clean_db_value(val: Any) -> Any:
    """Convert Pandas/NumPy scalar or NaN into a MySQL-safe Python primitive or None."""
    if val is None:
        return None
    if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
        return None
    if pd.isna(val):
        return None
    if hasattr(val, "item"):
        return val.item()
    return val


def _to_json_primitive(val: Any) -> Any:
    if hasattr(val, "__float__") and not isinstance(val, (int, float, bool)):
        return float(val)
    return val


def save_processed_dataset(
    filename: str,
    processed: Dict[str, Any],
    replace_existing: bool = True,
) -> Dict[str, Any]:
    """Store dataset metadata and normalized records across all 5 relational tables."""
    df: pd.DataFrame = processed["dataframe"]
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        if replace_existing:
            # ON DELETE CASCADE cleans child tables, and explicit deletes keep reset deterministic
            cursor.execute("DELETE FROM salary_details")
            cursor.execute("DELETE FROM placement_details")
            cursor.execute("DELETE FROM skills")
            cursor.execute("DELETE FROM academic_performance")
            cursor.execute("DELETE FROM students")
            cursor.execute("UPDATE dataset_uploads SET is_active = 0 WHERE is_active = 1")

        cursor.execute(
            """
            INSERT INTO dataset_uploads (
                filename,
                raw_row_count,
                processed_row_count,
                duplicate_count,
                columns_count,
                column_mapping_json,
                missing_values_json,
                validation_report_json,
                statistics_json,
                is_active
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 1)
            """,
            (
                filename,
                processed["raw_row_count"],
                processed["processed_row_count"],
                processed["duplicate_count"],
                processed["columns_count"],
                json.dumps(processed["resolved_mapping"]),
                json.dumps(processed["missing_values"]),
                json.dumps(processed["validation_report"]),
                json.dumps(processed["statistics"]),
            ),
        )
        dataset_id = cursor.lastrowid

        insert_student_sql = """
            INSERT INTO students (dataset_id, student_code, gender, specialization, degree_type)
            VALUES (%s, %s, %s, %s, %s)
        """
        insert_academic_sql = """
            INSERT INTO academic_performance (
                student_id, ssc_percentage, ssc_board, hsc_percentage, hsc_board,
                hsc_stream, degree_percentage, mba_percentage, cgpa
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        insert_skills_sql = """
            INSERT INTO skills (
                student_id, work_experience, work_experience_months,
                employability_test_percentage, internships_count,
                technical_skills_score, communication_skills_score
            ) VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        insert_placement_sql = """
            INSERT INTO placement_details (student_id, placement_status)
            VALUES (%s, %s)
        """
        insert_salary_sql = """
            INSERT INTO salary_details (placement_id, student_id, salary, salary_package_lpa)
            VALUES (%s, %s, %s, %s)
        """

        for _, row in df.iterrows():
            cursor.execute(
                insert_student_sql,
                (
                    dataset_id,
                    _clean_db_value(row.get("student_code")),
                    _clean_db_value(row.get("gender")),
                    _clean_db_value(row.get("specialization")),
                    _clean_db_value(row.get("degree_type")),
                ),
            )
            student_id = cursor.lastrowid

            cursor.execute(
                insert_academic_sql,
                (
                    student_id,
                    _clean_db_value(row.get("ssc_percentage")),
                    _clean_db_value(row.get("ssc_board")),
                    _clean_db_value(row.get("hsc_percentage")),
                    _clean_db_value(row.get("hsc_board")),
                    _clean_db_value(row.get("hsc_stream")),
                    _clean_db_value(row.get("degree_percentage")),
                    _clean_db_value(row.get("mba_percentage")),
                    _clean_db_value(row.get("cgpa")),
                ),
            )

            cursor.execute(
                insert_skills_sql,
                (
                    student_id,
                    _clean_db_value(row.get("work_experience")),
                    _clean_db_value(row.get("work_experience_months")) or 0,
                    _clean_db_value(row.get("employability_test_percentage")),
                    _clean_db_value(row.get("internships_count")),
                    _clean_db_value(row.get("technical_skills_score")),
                    _clean_db_value(row.get("communication_skills_score")),
                ),
            )

            placement_status = _clean_db_value(row.get("placement_status"))
            cursor.execute(insert_placement_sql, (student_id, placement_status))
            placement_id = cursor.lastrowid

            if placement_status == "Placed":
                cursor.execute(
                    insert_salary_sql,
                    (
                        placement_id,
                        student_id,
                        _clean_db_value(row.get("salary")),
                        _clean_db_value(row.get("salary_package_lpa")),
                    ),
                )

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()

    return get_active_dataset_summary(preview_limit=25)


def get_active_dataset_summary(preview_limit: int = 25, offset: int = 0) -> Dict[str, Any]:
    """Fetch the active dataset metadata and joined student preview rows from MySQL."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT *
            FROM dataset_uploads
            WHERE is_active = 1
            ORDER BY id DESC
            LIMIT 1
            """
        )
        upload_row = cursor.fetchone()

        if not upload_row:
            return {
                "has_dataset": False,
                "dataset": None,
                "preview": [],
                "total_stored_records": 0,
            }

        cursor.execute("SELECT COUNT(*) AS total FROM students")
        total_stored = int(cursor.fetchone()["total"])

        cursor.execute(
            """
            SELECT
                s.id,
                s.student_code,
                s.gender,
                s.specialization,
                s.degree_type,
                ap.ssc_percentage,
                ap.ssc_board,
                ap.hsc_percentage,
                ap.hsc_board,
                ap.hsc_stream,
                ap.degree_percentage,
                ap.mba_percentage,
                ap.cgpa,
                sk.work_experience,
                sk.work_experience_months,
                sk.employability_test_percentage,
                pd.placement_status,
                sd.salary,
                sd.salary_package_lpa
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            INNER JOIN skills sk ON sk.student_id = s.id
            INNER JOIN placement_details pd ON pd.student_id = s.id
            LEFT JOIN salary_details sd ON sd.placement_id = pd.id
            ORDER BY s.id ASC
            LIMIT %s OFFSET %s
            """,
            (preview_limit, offset),
        )
        preview_rows = cursor.fetchall()
        formatted_preview: List[Dict[str, Any]] = [
            {k: _to_json_primitive(v) for k, v in r.items()}
            for r in preview_rows
        ]

        return {
            "has_dataset": True,
            "total_stored_records": total_stored,
            "dataset": {
                "id": upload_row["id"],
                "filename": upload_row["filename"],
                "uploaded_at": upload_row["uploaded_at"].isoformat()
                if upload_row["uploaded_at"]
                else None,
                "raw_row_count": upload_row["raw_row_count"],
                "processed_row_count": upload_row["processed_row_count"],
                "duplicate_count": upload_row["duplicate_count"],
                "columns_count": upload_row["columns_count"],
                "column_mapping": json.loads(upload_row["column_mapping_json"]),
                "missing_values": json.loads(upload_row["missing_values_json"]),
                "validation_report": json.loads(upload_row["validation_report_json"]),
                "statistics": json.loads(upload_row["statistics_json"]),
            },
            "preview": formatted_preview,
        }
    finally:
        cursor.close()
        conn.close()


def clear_active_dataset() -> None:
    """Remove stored student records across all relational tables."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM salary_details")
        cursor.execute("DELETE FROM placement_details")
        cursor.execute("DELETE FROM skills")
        cursor.execute("DELETE FROM academic_performance")
        cursor.execute("DELETE FROM students")
        cursor.execute("UPDATE dataset_uploads SET is_active = 0 WHERE is_active = 1")
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()
