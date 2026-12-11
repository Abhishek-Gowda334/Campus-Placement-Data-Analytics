"""Pandas data validation, column mapping, and preprocessing pipeline for Campus Recruitment CSVs."""

from __future__ import annotations

import io
import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd


CANONICAL_SCHEMA: Dict[str, Dict[str, Any]] = {
    "gender": {
        "label": "Gender",
        "required": True,
        "dtype": "categorical",
        "aliases": ["gender", "sex", "student_gender"],
    },
    "ssc_percentage": {
        "label": "Secondary Education (%)",
        "required": True,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": [
            "ssc_p",
            "ssc_percentage",
            "secondary_education_percentage",
            "secondary_percentage",
            "tenth_percentage",
            "10th_percentage",
            "ssc",
            "ssc_marks",
        ],
    },
    "hsc_percentage": {
        "label": "Higher Secondary (%)",
        "required": True,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": [
            "hsc_p",
            "hsc_percentage",
            "higher_secondary_percentage",
            "twelfth_percentage",
            "12th_percentage",
            "hsc",
            "hsc_marks",
        ],
    },
    "degree_percentage": {
        "label": "Degree (%)",
        "required": True,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": [
            "degree_p",
            "degree_percentage",
            "graduation_percentage",
            "grad_percentage",
            "bachelor_percentage",
            "undergrad_percentage",
            "degree_marks",
        ],
    },
    "work_experience": {
        "label": "Work Experience",
        "required": True,
        "dtype": "work_experience",
        "aliases": [
            "workex",
            "work_experience",
            "work_exp",
            "experience",
            "has_work_experience",
            "work_experience_months",
        ],
    },
    "specialization": {
        "label": "Specialization",
        "required": True,
        "dtype": "categorical",
        "aliases": [
            "specialisation",
            "specialization",
            "mba_specialization",
            "branch",
            "major",
            "stream_specialization",
        ],
    },
    "mba_percentage": {
        "label": "MBA (%)",
        "required": True,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": [
            "mba_p",
            "mba_percentage",
            "pg_percentage",
            "post_grad_percentage",
            "mba_marks",
            "mba",
        ],
    },
    "employability_test_percentage": {
        "label": "Employability Test (%)",
        "required": True,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": [
            "etest_p",
            "employability_test_percentage",
            "employability_percentage",
            "etest",
            "aptitude_score",
            "aptitude_percentage",
            "employability_score",
        ],
    },
    "placement_status": {
        "label": "Placement Status",
        "required": True,
        "dtype": "status",
        "aliases": [
            "status",
            "placement_status",
            "placed",
            "placement_outcome",
            "outcome",
        ],
    },
    "salary": {
        "label": "Salary",
        "required": True,
        "dtype": "salary",
        "min": 0.0,
        "max": 100000000.0,
        "aliases": [
            "salary",
            "ctc",
            "package",
            "salary_package",
            "annual_salary",
            "salary_package_lpa",
        ],
    },
    # Optional fields supported in Kaggle and extended datasets
    "student_code": {
        "label": "Student ID / Serial No.",
        "required": False,
        "dtype": "string",
        "aliases": ["sl_no", "serial_no", "student_id", "student_code", "id", "roll_no"],
    },
    "ssc_board": {
        "label": "SSC Board",
        "required": False,
        "dtype": "categorical",
        "aliases": ["ssc_b", "ssc_board", "secondary_board"],
    },
    "hsc_board": {
        "label": "HSC Board",
        "required": False,
        "dtype": "categorical",
        "aliases": ["hsc_b", "hsc_board", "higher_secondary_board"],
    },
    "hsc_stream": {
        "label": "HSC Stream",
        "required": False,
        "dtype": "categorical",
        "aliases": ["hsc_s", "hsc_stream", "higher_secondary_stream"],
    },
    "degree_type": {
        "label": "Degree Type",
        "required": False,
        "dtype": "categorical",
        "aliases": ["degree_t", "degree_type", "undergrad_stream"],
    },
    "cgpa": {
        "label": "CGPA",
        "required": False,
        "dtype": "numeric",
        "min": 0.0,
        "max": 10.0,
        "aliases": ["cgpa", "gpa", "cumulative_gpa"],
    },
    "internships_count": {
        "label": "Internships Count",
        "required": False,
        "dtype": "numeric",
        "min": 0.0,
        "max": 50.0,
        "aliases": ["internships", "internships_count", "num_internships"],
    },
    "technical_skills_score": {
        "label": "Technical Skills Score",
        "required": False,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": ["technical_skills_score", "technical_skills", "tech_score"],
    },
    "communication_skills_score": {
        "label": "Communication Skills Score",
        "required": False,
        "dtype": "numeric",
        "min": 0.0,
        "max": 100.0,
        "aliases": ["communication_skills_score", "communication_skills", "comm_score"],
    },
}


def normalize_header(name: str) -> str:
    """Normalize a raw CSV column header into a canonical snake_case token."""
    text = str(name).strip().lower()
    text = text.replace("%", " percentage ")
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_")


def read_csv_bytes(file_bytes: bytes) -> pd.DataFrame:
    """Parse raw CSV bytes into a Pandas DataFrame with encoding fallback."""
    if not file_bytes or not file_bytes.strip():
        raise ValueError("Uploaded CSV file is empty.")

    last_error: Optional[Exception] = None
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            df = pd.read_csv(
                io.BytesIO(file_bytes),
                encoding=encoding,
                na_values=["", "NA", "N/A", "na", "null", "NULL", "None", "?"],
                keep_default_na=True,
            )
            df.columns = [str(col).strip() for col in df.columns]
            if df.empty or len(df.columns) == 0:
                raise ValueError("CSV contains headers but no data rows.")
            return df
        except UnicodeDecodeError as exc:
            last_error = exc
        except pd.errors.EmptyDataError as exc:
            raise ValueError("CSV file has no readable columns or rows.") from exc
        except pd.errors.ParserError as exc:
            raise ValueError(f"Invalid CSV formatting: {str(exc)}") from exc

    raise ValueError(f"Unable to decode CSV file encoding: {last_error}")


def auto_detect_column_mapping(csv_columns: List[str]) -> Dict[str, Optional[str]]:
    """Suggest canonical_field -> csv_column mappings based on aliases and normalization."""
    normalized_lookup = {normalize_header(col): col for col in csv_columns}
    used_csv_cols = set()
    mapping: Dict[str, Optional[str]] = {}

    for canonical_field, spec in CANONICAL_SCHEMA.items():
        matched_col: Optional[str] = None
        for alias in spec["aliases"]:
            norm_alias = normalize_header(alias)
            if norm_alias in normalized_lookup and normalized_lookup[norm_alias] not in used_csv_cols:
                matched_col = normalized_lookup[norm_alias]
                break

        # Soft substring fallback for descriptive headers
        if matched_col is None:
            for norm_col, orig_col in normalized_lookup.items():
                if orig_col in used_csv_cols:
                    continue
                if any(
                    len(normalize_header(alias)) >= 5 and normalize_header(alias) in norm_col
                    for alias in spec["aliases"]
                ):
                    matched_col = orig_col
                    break

        if matched_col is not None:
            used_csv_cols.add(matched_col)
        mapping[canonical_field] = matched_col

    return mapping


def resolve_column_mapping(
    csv_columns: List[str],
    user_mapping: Optional[Dict[str, Optional[str]]] = None,
) -> Tuple[Dict[str, Optional[str]], List[str], List[str]]:
    """
    Merge auto-detected mappings with optional user-supplied overrides.
    Returns (resolved_mapping, missing_required_fields, invalid_source_columns).
    """
    detected = auto_detect_column_mapping(csv_columns)
    resolved: Dict[str, Optional[str]] = dict(detected)
    invalid_sources: List[str] = []

    if user_mapping:
        csv_col_set = set(csv_columns)
        for canonical_field in CANONICAL_SCHEMA:
            if canonical_field in user_mapping:
                chosen = user_mapping[canonical_field]
                if chosen in ("", None):
                    resolved[canonical_field] = None
                elif chosen not in csv_col_set:
                    invalid_sources.append(f"{canonical_field} -> '{chosen}' (column not found)")
                else:
                    resolved[canonical_field] = chosen

    # Prevent mapping multiple required fields to the same source column
    seen_sources: Dict[str, str] = {}
    for canonical_field, source_col in resolved.items():
        if not source_col:
            continue
        if source_col in seen_sources:
            invalid_sources.append(
                f"Column '{source_col}' is mapped to both '{seen_sources[source_col]}' and '{canonical_field}'"
            )
        else:
            seen_sources[source_col] = canonical_field

    missing_required = [
        field
        for field, spec in CANONICAL_SCHEMA.items()
        if spec["required"] and not resolved.get(field)
    ]

    return resolved, missing_required, invalid_sources


def inspect_csv(file_bytes: bytes) -> Dict[str, Any]:
    """Inspect a CSV file to return headers, auto-suggested column mapping, and raw sample rows."""
    df = read_csv_bytes(file_bytes)
    csv_columns = list(df.columns)
    suggested_mapping = auto_detect_column_mapping(csv_columns)
    missing_required = [
        field
        for field, spec in CANONICAL_SCHEMA.items()
        if spec["required"] and not suggested_mapping.get(field)
    ]

    schema_fields = [
        {
            "field": field,
            "label": spec["label"],
            "required": spec["required"],
            "dtype": spec["dtype"],
            "mapped_to": suggested_mapping.get(field),
        }
        for field, spec in CANONICAL_SCHEMA.items()
    ]

    raw_preview = (
        df.head(5)
        .replace({np.nan: None})
        .to_dict(orient="records")
    )

    return {
        "raw_row_count": int(len(df)),
        "columns_count": int(len(csv_columns)),
        "csv_columns": csv_columns,
        "suggested_mapping": suggested_mapping,
        "missing_required": missing_required,
        "schema_fields": schema_fields,
        "raw_preview": raw_preview,
    }


def _normalize_gender(val: Any) -> Optional[str]:
    if pd.isna(val):
        return None
    s = str(val).strip().lower()
    if s in ("m", "male", "man"):
        return "Male"
    if s in ("f", "female", "woman"):
        return "Female"
    if s in ("other", "non-binary", "nb"):
        return "Other"
    return str(val).strip().title()


def _normalize_status(val: Any) -> Optional[str]:
    if pd.isna(val):
        return None
    s = str(val).strip().lower()
    if s in ("placed", "yes", "1", "true", "selected", "offered"):
        return "Placed"
    if s in ("not placed", "not_placed", "no", "0", "false", "unplaced", "rejected"):
        return "Not Placed"
    return None


def _normalize_workex(val: Any) -> Tuple[Optional[str], Optional[int]]:
    if pd.isna(val):
        return None, None
    s = str(val).strip().lower()
    if s in ("yes", "y", "true"):
        return "Yes", 12
    if s in ("no", "n", "false"):
        return "No", 0
    try:
        months = float(s)
        if months > 0:
            return "Yes", int(round(months))
        return "No", 0
    except ValueError:
        return None, None


def preprocess_dataset(
    file_bytes: bytes,
    user_mapping: Optional[Dict[str, Optional[str]]] = None,
) -> Dict[str, Any]:
    """
    Validate column mappings & data types, inspect missing values & duplicates,
    preprocess with Pandas, and compute dataset statistics.
    """
    raw_df = read_csv_bytes(file_bytes)
    csv_columns = list(raw_df.columns)
    resolved_mapping, missing_required, mapping_errors = resolve_column_mapping(
        csv_columns, user_mapping
    )

    if missing_required or mapping_errors:
        return {
            "valid": False,
            "errors": [
                *(
                    [f"Missing required column mapping for: {', '.join(missing_required)}"]
                    if missing_required
                    else []
                ),
                *mapping_errors,
            ],
            "csv_columns": csv_columns,
            "resolved_mapping": resolved_mapping,
            "missing_required": missing_required,
        }

    # Build canonical DataFrame with mapped columns
    mapped_data: Dict[str, pd.Series] = {}
    for canonical_field, source_col in resolved_mapping.items():
        if source_col and source_col in raw_df.columns:
            series = raw_df[source_col].copy()
            if series.dtype == object:
                series = series.apply(
                    lambda x: x.strip() if isinstance(x, str) else x
                )
                series = series.replace("", np.nan)
            mapped_data[canonical_field] = series

    work_df = pd.DataFrame(mapped_data)
    raw_row_count = int(len(work_df))

    # 1. Missing values inspection BEFORE imputation
    missing_values_report: List[Dict[str, Any]] = []
    total_missing_cells = 0
    for col in work_df.columns:
        missing_cnt = int(work_df[col].isna().sum())
        total_missing_cells += missing_cnt
        missing_values_report.append(
            {
                "field": col,
                "label": CANONICAL_SCHEMA[col]["label"],
                "source_column": resolved_mapping.get(col),
                "missing_count": missing_cnt,
                "missing_pct": round((missing_cnt / raw_row_count) * 100, 2)
                if raw_row_count > 0
                else 0.0,
            }
        )

    # 2. Data type validation
    validation_errors: List[str] = []
    validation_warnings: List[str] = []
    column_validation: List[Dict[str, Any]] = []

    for col in work_df.columns:
        spec = CANONICAL_SCHEMA[col]
        dtype_kind = spec["dtype"]
        non_null = work_df[col].dropna()
        non_null_count = int(len(non_null))

        if dtype_kind in ("numeric", "salary"):
            coerced = pd.to_numeric(work_df[col], errors="coerce")
            invalid_mask = work_df[col].notna() & coerced.isna()
            invalid_count = int(invalid_mask.sum())

            if non_null_count > 0 and invalid_count / non_null_count > 0.2:
                validation_errors.append(
                    f"Column '{resolved_mapping[col]}' (mapped to {spec['label']}) contains {invalid_count} non-numeric values."
                )
            elif invalid_count > 0:
                validation_warnings.append(
                    f"{invalid_count} non-numeric entries in '{resolved_mapping[col]}' were coerced to missing and handled."
                )

            # Range validation
            valid_nums = coerced.dropna()
            out_of_range = 0
            if "min" in spec and "max" in spec and len(valid_nums) > 0:
                out_of_range = int(
                    ((valid_nums < spec["min"]) | (valid_nums > spec["max"])).sum()
                )
                if out_of_range > 0:
                    validation_warnings.append(
                        f"{out_of_range} values in '{resolved_mapping[col]}' fell outside [{spec['min']}, {spec['max']}]."
                    )

            work_df[col] = coerced
            column_validation.append(
                {
                    "field": col,
                    "source_column": resolved_mapping.get(col),
                    "expected_type": "Numeric",
                    "status": "Invalid" if (non_null_count > 0 and invalid_count / non_null_count > 0.2) else "Valid",
                    "invalid_values": invalid_count,
                }
            )
        elif dtype_kind == "status":
            normalized_status = work_df[col].apply(_normalize_status)
            invalid_mask = work_df[col].notna() & normalized_status.isna()
            invalid_count = int(invalid_mask.sum())
            if non_null_count > 0 and invalid_count / non_null_count > 0.2:
                validation_errors.append(
                    f"Column '{resolved_mapping[col]}' has {invalid_count} unrecognized placement status values (expected Placed / Not Placed)."
                )
            work_df[col] = normalized_status
            column_validation.append(
                {
                    "field": col,
                    "source_column": resolved_mapping.get(col),
                    "expected_type": "Categorical (Placed / Not Placed)",
                    "status": "Invalid" if (non_null_count > 0 and invalid_count / non_null_count > 0.2) else "Valid",
                    "invalid_values": invalid_count,
                }
            )
        elif dtype_kind == "work_experience":
            parsed = work_df[col].apply(_normalize_workex)
            workex_labels = parsed.apply(lambda pair: pair[0])
            workex_months = parsed.apply(lambda pair: pair[1])
            invalid_mask = work_df[col].notna() & workex_labels.isna()
            invalid_count = int(invalid_mask.sum())
            if non_null_count > 0 and invalid_count / non_null_count > 0.2:
                validation_errors.append(
                    f"Column '{resolved_mapping[col]}' has {invalid_count} unrecognized work experience values (expected Yes/No or months)."
                )
            work_df[col] = workex_labels
            work_df["work_experience_months"] = workex_months
            column_validation.append(
                {
                    "field": col,
                    "source_column": resolved_mapping.get(col),
                    "expected_type": "Categorical / Numeric (Yes/No or Months)",
                    "status": "Invalid" if (non_null_count > 0 and invalid_count / non_null_count > 0.2) else "Valid",
                    "invalid_values": invalid_count,
                }
            )
        else:
            if col == "gender":
                work_df[col] = work_df[col].apply(_normalize_gender)
            column_validation.append(
                {
                    "field": col,
                    "source_column": resolved_mapping.get(col),
                    "expected_type": "Text / Categorical",
                    "status": "Valid",
                    "invalid_values": 0,
                }
            )

    if validation_errors:
        return {
            "valid": False,
            "errors": validation_errors,
            "warnings": validation_warnings,
            "csv_columns": csv_columns,
            "resolved_mapping": resolved_mapping,
            "missing_values": missing_values_report,
            "column_validation": column_validation,
        }

    # 3. Duplicate detection BEFORE deduplication
    dedup_subset = [
        c for c in work_df.columns if c not in ("student_code", "work_experience_months")
    ]
    duplicate_mask = work_df.duplicated(subset=dedup_subset, keep="first")
    duplicate_count = int(duplicate_mask.sum())
    if duplicate_count > 0:
        validation_warnings.append(
            f"Removed {duplicate_count} duplicate student record(s) during preprocessing."
        )
    work_df = work_df.loc[~duplicate_mask].copy()

    # Drop rows with missing placement_status target
    before_status_drop = len(work_df)
    work_df = work_df.dropna(subset=["placement_status"]).copy()
    dropped_no_status = int(before_status_drop - len(work_df))
    if dropped_no_status > 0:
        validation_warnings.append(
            f"Dropped {dropped_no_status} row(s) missing valid placement status."
        )

    if work_df.empty:
        return {
            "valid": False,
            "errors": ["No valid student records remain after validation."],
            "csv_columns": csv_columns,
            "resolved_mapping": resolved_mapping,
        }

    # 4. Handle missing values cleanly with Pandas
    numeric_impute_cols = [
        "ssc_percentage",
        "hsc_percentage",
        "degree_percentage",
        "employability_test_percentage",
        "mba_percentage",
    ]
    for col in numeric_impute_cols:
        if work_df[col].isna().any():
            median_val = float(work_df[col].median()) if work_df[col].notna().any() else 0.0
            work_df[col] = work_df[col].fillna(round(median_val, 2))
        work_df[col] = work_df[col].clip(0.0, 100.0).round(2)

    for cat_col, fallback in [
        ("gender", "Unknown"),
        ("specialization", "General"),
        ("work_experience", "No"),
    ]:
        if work_df[cat_col].isna().any():
            mode_series = work_df[cat_col].mode()
            fill_val = str(mode_series.iloc[0]) if not mode_series.empty else fallback
            work_df[cat_col] = work_df[cat_col].fillna(fill_val)

    default_exp_months = pd.Series(
        np.where(work_df["work_experience"] == "Yes", 12, 0),
        index=work_df.index,
    )
    work_df["work_experience_months"] = (
        work_df["work_experience_months"]
        .fillna(default_exp_months)
        .astype(int)
    )

    for opt_cat in ("ssc_board", "hsc_board", "hsc_stream", "degree_type"):
        if opt_cat not in work_df.columns:
            work_df[opt_cat] = None
        else:
            work_df[opt_cat] = work_df[opt_cat].where(work_df[opt_cat].notna(), None)

    # Salary cleanup & LPA conversion
    placed_mask = work_df["placement_status"] == "Placed"
    placed_salaries = work_df.loc[placed_mask, "salary"].dropna()
    placed_median_salary = float(placed_salaries.median()) if len(placed_salaries) > 0 else 0.0

    # Ensure Not Placed rows have NULL salary; Placed rows with missing salary get placed median
    work_df.loc[~placed_mask, "salary"] = np.nan
    missing_placed_salary = placed_mask & work_df["salary"].isna()
    if missing_placed_salary.any() and placed_median_salary > 0:
        work_df.loc[missing_placed_salary, "salary"] = round(placed_median_salary, 2)
        validation_warnings.append(
            f"Imputed {int(missing_placed_salary.sum())} missing salary value(s) for Placed students using placed median."
        )

    # Detect whether salary is in annual INR (e.g. 270000) or already in LPA (e.g. 8.5)
    is_lpa_scale = 0 < placed_median_salary <= 100
    if is_lpa_scale:
        work_df["salary_package_lpa"] = work_df["salary"].round(2)
        work_df["salary"] = (work_df["salary"] * 100000.0).round(2)
    else:
        work_df["salary"] = work_df["salary"].round(2)
        work_df["salary_package_lpa"] = (work_df["salary"] / 100000.0).round(2)

    # Derived / optional columns for DB compatibility
    if "cgpa" not in work_df.columns or work_df["cgpa"].isna().all():
        work_df["cgpa"] = (work_df["degree_percentage"] / 10.0).round(2)
    else:
        work_df["cgpa"] = work_df["cgpa"].fillna((work_df["degree_percentage"] / 10.0)).round(2)

    for opt_num in ("internships_count", "technical_skills_score", "communication_skills_score"):
        if opt_num not in work_df.columns:
            work_df[opt_num] = None

    if "student_code" not in work_df.columns:
        work_df["student_code"] = [f"STU-{i:04d}" for i in range(1, len(work_df) + 1)]
    else:
        work_df["student_code"] = [
            str(val) if pd.notna(val) else f"STU-{i:04d}"
            for i, val in enumerate(work_df["student_code"], start=1)
        ]

    # 5. Compute comprehensive Pandas statistics
    processed_row_count = int(len(work_df))
    placed_count = int(placed_mask.sum())
    not_placed_count = processed_row_count - placed_count
    placement_rate = round((placed_count / processed_row_count) * 100, 2) if processed_row_count else 0.0

    stat_cols = [
        ("ssc_percentage", "Secondary Education (%)"),
        ("hsc_percentage", "Higher Secondary (%)"),
        ("degree_percentage", "Degree (%)"),
        ("employability_test_percentage", "Employability Test (%)"),
        ("mba_percentage", "MBA (%)"),
        ("salary", "Salary (INR)"),
        ("salary_package_lpa", "Salary (LPA)"),
    ]
    numeric_stats: List[Dict[str, Any]] = []
    for col, label in stat_cols:
        series = work_df[col].dropna()
        if series.empty:
            continue
        desc = series.describe(percentiles=[0.25, 0.5, 0.75])
        numeric_stats.append(
            {
                "field": col,
                "label": label,
                "count": int(desc["count"]),
                "mean": round(float(desc["mean"]), 2),
                "std": round(float(desc["std"]), 2) if pd.notna(desc["std"]) else 0.0,
                "min": round(float(desc["min"]), 2),
                "p25": round(float(desc["25%"]), 2),
                "median": round(float(desc["50%"]), 2),
                "p75": round(float(desc["75%"]), 2),
                "max": round(float(desc["max"]), 2),
            }
        )

    def category_breakdown(col_name: str) -> List[Dict[str, Any]]:
        grouped = (
            work_df.groupby(col_name, dropna=False)
            .agg(
                count=("placement_status", "size"),
                placed=("placement_status", lambda s: int((s == "Placed").sum())),
                avg_salary_lpa=("salary_package_lpa", "mean"),
            )
            .reset_index()
        )
        rows = []
        for _, row in grouped.iterrows():
            cnt = int(row["count"])
            pl = int(row["placed"])
            rows.append(
                {
                    "category": str(row[col_name]),
                    "count": cnt,
                    "placed": pl,
                    "not_placed": cnt - pl,
                    "placement_rate": round((pl / cnt) * 100, 1) if cnt else 0.0,
                    "avg_salary_lpa": round(float(row["avg_salary_lpa"]), 2)
                    if pd.notna(row["avg_salary_lpa"])
                    else None,
                }
            )
        return rows

    statistics = {
        "summary": {
            "raw_row_count": raw_row_count,
            "processed_row_count": processed_row_count,
            "duplicate_count": duplicate_count,
            "total_missing_cells": total_missing_cells,
            "placed_count": placed_count,
            "not_placed_count": not_placed_count,
            "placement_rate": placement_rate,
            "avg_salary_lpa": round(float(work_df["salary_package_lpa"].mean()), 2)
            if work_df["salary_package_lpa"].notna().any()
            else 0.0,
            "max_salary_lpa": round(float(work_df["salary_package_lpa"].max()), 2)
            if work_df["salary_package_lpa"].notna().any()
            else 0.0,
        },
        "numeric_stats": numeric_stats,
        "breakdowns": {
            "specialization": category_breakdown("specialization"),
            "gender": category_breakdown("gender"),
            "work_experience": category_breakdown("work_experience"),
            "placement_status": category_breakdown("placement_status"),
        },
    }

    validation_report = {
        "valid": True,
        "warnings": validation_warnings,
        "columns": column_validation,
    }

    return {
        "valid": True,
        "dataframe": work_df,
        "raw_row_count": raw_row_count,
        "processed_row_count": processed_row_count,
        "duplicate_count": duplicate_count,
        "columns_count": int(len(csv_columns)),
        "resolved_mapping": resolved_mapping,
        "missing_values": missing_values_report,
        "validation_report": validation_report,
        "statistics": statistics,
    }
