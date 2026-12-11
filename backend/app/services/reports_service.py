"""Backend report generation service producing JSON previews, CSV exports, and ReportLab PDF reports."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from reportlab.lib import colors  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet  # noqa: E402
from reportlab.lib.units import inch  # noqa: E402
from reportlab.platypus import (  # noqa: E402
    Image,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.services.analytics_service import (  # noqa: E402
    get_overview_dashboard_data,
    get_placement_analytics,
    get_salary_analytics,
    get_students_directory,
)
from app.services.dataset_service import get_active_dataset_summary  # noqa: E402
from app.services.ml_service import get_model_status  # noqa: E402

NAVY_HEX = "#0B1930"
BLUE_HEX = "#2563EB"
LIGHT_BLUE_HEX = "#60A5FA"
SLATE_BG_HEX = "#F4F7FB"

REPORT_DEFINITIONS = {
    "overall": {
        "id": "overall",
        "title": "Overall Placement Report",
        "subtitle": "Executive placement rates, student totals, specialization outcomes, and headline salary metrics",
    },
    "academic": {
        "id": "academic",
        "title": "Student Academic Performance Report",
        "subtitle": "CGPA averages, academic score band conversion, and placed vs. non-placed comparisons",
    },
    "factors": {
        "id": "factors",
        "title": "Placement Factor Analysis Report",
        "subtitle": "Work experience, specialization, employability test scores, and Pearson correlations",
    },
    "salary": {
        "id": "salary",
        "title": "Salary Analysis Report",
        "subtitle": "Mean, median, min, max CTC (LPA), specialization benchmarks, and academic-salary trends",
    },
    "ml": {
        "id": "ml",
        "title": "Machine Learning Model Performance Report",
        "subtitle": "Logistic Regression, Decision Tree, and Random Forest evaluation metrics & feature weights",
    },
}


def get_reports_bundle() -> Dict[str, Any]:
    """Assemble live backend data for all 5 report views."""
    dataset_info = get_active_dataset_summary(preview_limit=1, offset=0)
    overview = get_overview_dashboard_data()
    placement = get_placement_analytics()
    salary = get_salary_analytics()
    students_meta = get_students_directory(limit=10, offset=0)
    ml_status = get_model_status()

    active_ds = dataset_info.get("dataset")
    dataset_summary = (
        {
            "filename": active_ds["filename"],
            "uploaded_at": active_ds["uploaded_at"],
            "raw_row_count": active_ds["raw_row_count"],
            "processed_row_count": active_ds["processed_row_count"],
            "duplicate_count": active_ds["duplicate_count"],
            "columns_count": active_ds["columns_count"],
            "total_missing_cells": active_ds["statistics"]["summary"]["total_missing_cells"],
        }
        if active_ds
        else None
    )

    return {
        "has_data": overview["has_data"],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "report_types": list(REPORT_DEFINITIONS.values()),
        "dataset_summary": dataset_summary,
        "overview": overview,
        "placement": placement,
        "salary": salary,
        "cohort_summary": students_meta["cohort_summary"],
        "filter_options": {
            "specializations": students_meta["specializations"],
            "score_bounds": students_meta.get("score_bounds", {"min": 0, "max": 100}),
        },
        "ml": ml_status,
    }


def _csv_bytes_from_rows(headers: List[str], rows: List[List[Any]], preamble: Optional[List[List[Any]]] = None) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    if preamble:
        for line in preamble:
            writer.writerow(line)
        writer.writerow([])
    writer.writerow(headers)
    for r in rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8-sig")


def generate_report_csv(report_type: str) -> Tuple[bytes, str]:
    """Generate a structured CSV export for one of the 5 report types."""
    if report_type not in REPORT_DEFINITIONS:
        raise ValueError(f"Unsupported report type: '{report_type}'.")

    bundle = get_reports_bundle()
    if not bundle["has_data"]:
        raise ValueError("No dataset is currently stored in MySQL.")

    ds_name = (bundle["dataset_summary"] or {}).get("filename", "dataset")
    preamble = [
        ["Project", "Campus Placement Analytics & Prediction System"],
        ["Report", REPORT_DEFINITIONS[report_type]["title"]],
        ["Source Dataset", ds_name],
        ["Generated At (UTC)", bundle["generated_at"]],
    ]

    if report_type == "overall":
        kpis = bundle["overview"]["kpis"]
        preamble.extend([
            ["Total Students", kpis["total_students"]],
            ["Total Placed", kpis["total_placed"]],
            ["Total Not Placed", kpis["total_not_placed"]],
            ["Placement Rate (%)", kpis["placement_percentage"]],
            ["Average Salary (LPA)", kpis["average_salary_lpa"]],
            ["Highest Salary (LPA)", kpis["highest_salary_lpa"]],
        ])
        sal_map = {
            r["specialization"]: r for r in bundle["salary"].get("by_specialization", [])
        }
        headers = [
            "Specialization",
            "Total Students",
            "Placed",
            "Not Placed",
            "Placement Rate (%)",
            "Avg CGPA",
            "Avg Salary (LPA)",
            "Max Salary (LPA)",
        ]
        rows = []
        for r in bundle["placement"]["by_specialization"]:
            s_row = sal_map.get(r["specialization"], {})
            rows.append([
                r["specialization"],
                r["total_students"],
                r["placed_count"],
                r["not_placed_count"],
                r["placement_percentage"],
                r["avg_cgpa"],
                s_row.get("avg_salary_lpa", ""),
                s_row.get("max_salary_lpa", ""),
            ])
        return _csv_bytes_from_rows(headers, rows, preamble), "overall_placement_report.csv"

    if report_type == "academic":
        headers = [
            "Academic Band",
            "Total Students",
            "Placed",
            "Not Placed",
            "Placement Rate (%)",
            "Average CGPA",
        ]
        rows = [
            [
                r["performance_band"],
                r["total_students"],
                r["placed_count"],
                r["not_placed_count"],
                r["placement_percentage"],
                r["avg_cgpa"],
            ]
            for r in bundle["placement"]["by_academic_performance"]
        ]
        # Append Placed vs Not Placed comparison
        rows.append([])
        rows.append(["Placement Status", "Student Count", "Avg CGPA", "Avg SSC %", "Avg HSC %", "Avg Degree %", "Avg MBA %"])
        for r in bundle["placement"]["avg_cgpa_by_status"]:
            rows.append([
                r["placement_status"],
                r["student_count"],
                r["avg_cgpa"],
                r["avg_ssc_percentage"],
                r["avg_hsc_percentage"],
                r["avg_degree_percentage"],
                r["avg_mba_percentage"],
            ])
        return _csv_bytes_from_rows(headers, rows, preamble), "student_academic_performance_report.csv"

    if report_type == "factors":
        headers = ["Factor / Category", "Group", "Total Students", "Placed", "Not Placed", "Placement Rate (%)"]
        rows = []
        for w in bundle["placement"]["by_work_experience"]:
            rows.append(["Work Experience", w["work_experience"], w["total_students"], w["placed_count"], w["not_placed_count"], w["placement_percentage"]])
        for sp in bundle["placement"]["by_specialization"]:
            rows.append(["Specialization", sp["specialization"], sp["total_students"], sp["placed_count"], sp["not_placed_count"], sp["placement_percentage"]])
        for eb in bundle["placement"]["by_employability_band"]:
            rows.append(["Employability Test", eb["test_band"], eb["total_students"], eb["placed_count"], eb["not_placed_count"], eb["placement_percentage"]])
        rows.append([])
        rows.append(["Feature", "Pearson Correlation with Placed (r)"])
        for c in bundle["placement"]["correlation_matrix"].get("placement_correlations", []):
            rows.append([c["factor"], c["correlation"]])
        return _csv_bytes_from_rows(headers, rows, preamble), "placement_factor_analysis_report.csv"

    if report_type == "salary":
        sal = bundle["salary"]
        s_sum = sal["summary"]
        preamble.extend([
            ["Placed Offers Analyzed", s_sum["placed_with_salary"]],
            ["Average Salary (LPA)", s_sum["avg_salary_lpa"]],
            ["Median Salary (LPA)", s_sum["median_salary_lpa"]],
            ["Highest Salary (LPA)", s_sum["max_salary_lpa"]],
            ["Lowest Salary (LPA)", s_sum["min_salary_lpa"]],
            ["Non-Placed Excluded", sal["excluded"]["non_placed_excluded"]],
        ])
        headers = [
            "Specialization",
            "Placed Students",
            "Avg Salary (LPA)",
            "Median Salary (LPA)",
            "Min Salary (LPA)",
            "Max Salary (LPA)",
        ]
        rows = [
            [
                r["specialization"],
                r["placed_students"],
                r["avg_salary_lpa"],
                r.get("median_salary_lpa", ""),
                r["min_salary_lpa"],
                r["max_salary_lpa"],
            ]
            for r in sal["by_specialization"]
        ]
        rows.append([])
        rows.append(["Academic Band", "Placed Students", "Avg CGPA", "Avg Salary (LPA)", "Min Salary (LPA)", "Max Salary (LPA)"])
        for b in sal["academic_vs_salary_bands"]:
            rows.append([
                b["academic_band"],
                b["placed_students"],
                b["avg_cgpa"],
                b["avg_salary_lpa"],
                b["min_salary_lpa"],
                b["max_salary_lpa"],
            ])
        return _csv_bytes_from_rows(headers, rows, preamble), "salary_analysis_report.csv"

    # report_type == "ml"
    ml = bundle["ml"]
    if not ml.get("trained"):
        raise ValueError("Machine learning models have not been trained yet.")
    preamble.extend([
        ["Selected Best Model", ml["best_model_name"]],
        ["Train Records", ml["dataset_summary"]["train_records"]],
        ["Test Records", ml["dataset_summary"]["test_records"]],
        ["Excluded Leakage Fields", ", ".join(ml["excluded_leakage_fields"])],
    ])
    headers = ["Model Name", "Accuracy", "Precision", "Recall", "F1-Score", "5-Fold CV F1", "TN", "FP", "FN", "TP"]
    rows = [
        [
            m["model_name"],
            m["accuracy"],
            m["precision"],
            m["recall"],
            m["f1_score"],
            m["cv_f1_mean"],
            m["confusion_matrix"]["tn"],
            m["confusion_matrix"]["fp"],
            m["confusion_matrix"]["fn"],
            m["confusion_matrix"]["tp"],
        ]
        for m in ml["models_comparison"]
    ]
    return _csv_bytes_from_rows(headers, rows, preamble), "ml_model_performance_report.csv"


def generate_filtered_students_csv(
    search: str = "",
    specialization: str = "",
    status: str = "",
    work_experience: str = "",
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
) -> Tuple[bytes, int]:
    """Export all matching student records from MySQL as CSV."""
    res = get_students_directory(
        search=search,
        specialization=specialization,
        status=status,
        work_experience=work_experience,
        min_score=min_score,
        max_score=max_score,
        limit=100000,
        offset=0,
    )
    if not res["has_data"]:
        raise ValueError("No dataset is currently stored in MySQL.")

    headers = [
        "Student Code",
        "Gender",
        "Specialization",
        "SSC %",
        "HSC %",
        "Degree %",
        "CGPA",
        "MBA %",
        "Employability Test %",
        "Work Experience",
        "Placement Status",
        "Salary (INR)",
        "Salary (LPA)",
    ]
    rows = [
        [
            s["student_code"],
            s["gender"],
            s["specialization"],
            s["ssc_percentage"],
            s["hsc_percentage"],
            s["degree_percentage"],
            s["cgpa"],
            s["mba_percentage"],
            s["employability_test_percentage"],
            s["work_experience"],
            s["placement_status"],
            s["salary"] if s["salary"] is not None else "",
            s["salary_package_lpa"] if s["salary_package_lpa"] is not None else "",
        ]
        for s in res["students"]
    ]
    preamble = [
        ["Project", "Campus Placement Analytics & Prediction System"],
        ["Export", "Filtered Student Records"],
        ["Specialization Filter", specialization or "All"],
        ["Placement Status Filter", status or "All"],
        ["Work Experience Filter", work_experience or "All"],
        ["Academic Score Range", f"{min_score if min_score is not None else 'Min'} to {max_score if max_score is not None else 'Max'}"],
        ["Total Exported Rows", len(rows)],
    ]
    return _csv_bytes_from_rows(headers, rows, preamble), len(rows)


def _render_chart_placed_and_specialization(bundle: Dict[str, Any]) -> io.BytesIO:
    fig, axes = plt.subplots(1, 2, figsize=(9.2, 3.3), dpi=180)
    fig.patch.set_facecolor("white")

    # Left: Donut chart Placed vs Not Placed
    kpis = bundle["overview"]["kpis"]
    counts = [kpis["total_placed"], kpis["total_not_placed"]]
    labels = [f"Placed ({kpis['total_placed']})", f"Not Placed ({kpis['total_not_placed']})"]
    axes[0].pie(
        counts,
        labels=labels,
        colors=[BLUE_HEX, NAVY_HEX],
        autopct="%1.1f%%",
        startangle=90,
        wedgeprops={"width": 0.42, "edgecolor": "white", "linewidth": 1.5},
        textprops={"fontsize": 8.5, "color": NAVY_HEX},
    )
    axes[0].set_title("Placed vs. Not Placed", fontsize=10, fontweight="bold", color=NAVY_HEX)

    # Right: Placement Rate by Specialization
    specs = bundle["placement"]["by_specialization"]
    sp_names = [s["specialization"] for s in specs]
    sp_rates = [s["placement_percentage"] for s in specs]
    bars = axes[1].bar(sp_names, sp_rates, color=BLUE_HEX, width=0.5)
    axes[1].set_ylim(0, 105)
    axes[1].set_ylabel("Placement Rate (%)", fontsize=8.5, color=NAVY_HEX)
    axes[1].set_title("Placement Rate by Specialization", fontsize=10, fontweight="bold", color=NAVY_HEX)
    axes[1].grid(axis="y", linestyle="--", alpha=0.35)
    axes[1].tick_params(axis="both", labelsize=8)
    for bar in bars:
        h = bar.get_height()
        axes[1].text(
            bar.get_x() + bar.get_width() / 2.0,
            h + 2,
            f"{h:.1f}%",
            ha="center",
            va="bottom",
            fontsize=8,
            color=NAVY_HEX,
            fontweight="bold",
        )

    plt.tight_layout(pad=1.4)
    out = io.BytesIO()
    fig.savefig(out, format="png", dpi=180)
    plt.close(fig)
    out.seek(0)
    return out


def _render_chart_academic_and_salary(bundle: Dict[str, Any]) -> io.BytesIO:
    fig, axes = plt.subplots(1, 2, figsize=(9.2, 3.3), dpi=180)
    fig.patch.set_facecolor("white")

    # Left: Placement Rate by Academic Band
    acad = bundle["placement"]["by_academic_performance"]
    bands = [a["performance_band"] for a in acad]
    rates = [a["placement_percentage"] for a in acad]
    axes[0].plot(bands, rates, marker="o", linewidth=2.3, color=BLUE_HEX, markersize=6, markerfacecolor=NAVY_HEX)
    axes[0].set_ylim(0, 108)
    axes[0].set_ylabel("Placement Rate (%)", fontsize=8.5, color=NAVY_HEX)
    axes[0].set_title("Placement Trend by Academic Tier", fontsize=10, fontweight="bold", color=NAVY_HEX)
    axes[0].grid(axis="y", linestyle="--", alpha=0.35)
    axes[0].tick_params(axis="x", labelsize=7.5, rotation=10)
    axes[0].tick_params(axis="y", labelsize=8)

    # Right: Salary Distribution Brackets (Placed Students)
    brackets = bundle["salary"].get("salary_brackets", [])
    if brackets:
        b_labels = [b["salary_bracket"] for b in brackets]
        b_counts = [b["student_count"] for b in brackets]
        axes[1].bar(b_labels, b_counts, color=NAVY_HEX, width=0.55)
        axes[1].set_ylabel("Placed Students", fontsize=8.5, color=NAVY_HEX)
        axes[1].set_title("Salary Distribution (Placed Students)", fontsize=10, fontweight="bold", color=NAVY_HEX)
        axes[1].grid(axis="y", linestyle="--", alpha=0.35)
        axes[1].tick_params(axis="x", labelsize=7, rotation=12)
        axes[1].tick_params(axis="y", labelsize=8)
    else:
        axes[1].text(0.5, 0.5, "No placed salary records", ha="center", va="center", fontsize=9)
        axes[1].axis("off")

    plt.tight_layout(pad=1.4)
    out = io.BytesIO()
    fig.savefig(out, format="png", dpi=180)
    plt.close(fig)
    out.seek(0)
    return out


def _render_chart_ml_comparison(ml_status: Dict[str, Any]) -> Optional[io.BytesIO]:
    if not ml_status.get("trained"):
        return None
    models = ml_status.get("models_comparison", [])
    if not models:
        return None

    fig, ax = plt.subplots(figsize=(8.6, 2.9), dpi=180)
    fig.patch.set_facecolor("white")

    names = [m["model_name"] for m in models]
    x = range(len(names))
    w = 0.2

    acc = [m["accuracy"] * 100 for m in models]
    prec = [m["precision"] * 100 for m in models]
    rec = [m["recall"] * 100 for m in models]
    f1 = [m["f1_score"] * 100 for m in models]

    ax.bar([i - 1.5 * w for i in x], acc, width=w, label="Accuracy", color=NAVY_HEX)
    ax.bar([i - 0.5 * w for i in x], prec, width=w, label="Precision", color=BLUE_HEX)
    ax.bar([i + 0.5 * w for i in x], rec, width=w, label="Recall", color=LIGHT_BLUE_HEX)
    ax.bar([i + 1.5 * w for i in x], f1, width=w, label="F1-Score", color="#1D4ED8")

    ax.set_xticks(list(x))
    ax.set_xticklabels(names, fontsize=8.5)
    ax.set_ylim(0, 108)
    ax.set_ylabel("Score (%)", fontsize=8.5, color=NAVY_HEX)
    ax.set_title("ML Classifier Evaluation Comparison (Held-Out Test Split)", fontsize=10, fontweight="bold", color=NAVY_HEX)
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.legend(loc="lower right", fontsize=7.5, ncol=4)

    plt.tight_layout(pad=1.2)
    out = io.BytesIO()
    fig.savefig(out, format="png", dpi=180)
    plt.close(fig)
    out.seek(0)
    return out


def _styled_table(data: List[List[Any]], col_widths: Optional[List[float]] = None) -> Table:
    tbl = Table(data, colWidths=col_widths, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(NAVY_HEX)),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 7),
                ("TOPPADDING", (0, 0), (-1, 0), 7),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor(SLATE_BG_HEX)]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 1), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 1), (-1, -1), 5),
            ]
        )
    )
    return tbl


def _add_page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.drawRightString(
        A4[0] - 0.6 * inch,
        0.4 * inch,
        f"Campus Placement Analytics & Prediction System  |  Page {doc.page}",
    )
    canvas.restoreState()


def generate_report_pdf(report_type: str) -> Tuple[bytes, str]:
    """Generate a formatted, chart-rich PDF report containing project title, dataset summary, KPIs, charts, key findings, and ML metrics."""
    if report_type not in REPORT_DEFINITIONS:
        raise ValueError(f"Unsupported report type: '{report_type}'.")

    bundle = get_reports_bundle()
    if not bundle["has_data"]:
        raise ValueError("No dataset is currently stored in MySQL.")

    report_meta = REPORT_DEFINITIONS[report_type]
    ds = bundle["dataset_summary"] or {}
    kpis = bundle["overview"]["kpis"]
    sal_sum = bundle["salary"]["summary"]
    ml = bundle["ml"]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.65 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontSize=16,
        leading=20,
        textColor=colors.white,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#DBEAFE"),
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor(NAVY_HEX),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyTextCustom",
        parent=styles["Normal"],
        fontSize=8.8,
        leading=12.5,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=4,
    )

    story: List[Any] = []

    # 1. Project Title & Report Banner
    banner_table = Table(
        [
            [
                Paragraph("Campus Placement Analytics &amp; Prediction System", title_style),
            ],
            [
                Paragraph(
                    f"<b>{report_meta['title']}</b> — {report_meta['subtitle']}<br/>"
                    f"Generated: {bundle['generated_at'][:19].replace('T', ' ')} UTC",
                    subtitle_style,
                ),
            ],
        ],
        colWidths=[7.15 * inch],
    )
    banner_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(NAVY_HEX)),
                ("TOPPADDING", (0, 0), (-1, 0), 12),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 12),
                ("LEFTPADDING", (0, 0), (-1, -1), 14),
                ("RIGHTPADDING", (0, 0), (-1, -1), 14),
            ]
        )
    )
    story.append(banner_table)
    story.append(Spacer(1, 10))

    # 2. Dataset Summary
    story.append(Paragraph("1. Dataset Summary", section_style))
    ds_rows = [
        ["Active CSV File", ds.get("filename", "MySQL Dataset"), "Total Student Records", str(kpis["total_students"])],
        ["Raw CSV Rows", str(ds.get("raw_row_count", kpis["total_students"])), "Duplicates Removed", str(ds.get("duplicate_count", 0))],
        ["Missing Cells Handled", str(ds.get("total_missing_cells", 0)), "Source Columns", str(ds.get("columns_count", "—"))],
    ]
    ds_tbl = Table(ds_rows, colWidths=[1.65 * inch, 1.9 * inch, 1.75 * inch, 1.85 * inch])
    ds_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor(SLATE_BG_HEX)),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor(SLATE_BG_HEX)),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(ds_tbl)

    # 3. Important KPIs
    story.append(Paragraph("2. Important KPIs", section_style))
    kpi_data = [
        ["Total Students", "Placed Students", "Not Placed", "Placement Rate", "Avg Salary", "Median / Max Salary"],
        [
            str(kpis["total_students"]),
            str(kpis["total_placed"]),
            str(kpis["total_not_placed"]),
            f"{kpis['placement_percentage']}%",
            f"{kpis['average_salary_lpa']} LPA",
            f"{sal_sum.get('median_salary_lpa', 0)} / {kpis['highest_salary_lpa']} LPA",
        ],
    ]
    story.append(_styled_table(kpi_data, col_widths=[1.1 * inch, 1.15 * inch, 1.0 * inch, 1.15 * inch, 1.15 * inch, 1.6 * inch]))

    # 4. Charts
    story.append(Paragraph("3. Visual Analytics Charts", section_style))
    chart1_buf = _render_chart_placed_and_specialization(bundle)
    story.append(Image(chart1_buf, width=7.1 * inch, height=2.55 * inch))
    story.append(Spacer(1, 6))

    chart2_buf = _render_chart_academic_and_salary(bundle)
    story.append(Image(chart2_buf, width=7.1 * inch, height=2.55 * inch))

    # 5. Report-Specific Breakdown Table
    story.append(Paragraph(f"4. {report_meta['title']} — Detailed Breakdown", section_style))
    if report_type in ("overall", "factors"):
        spec_tbl_data = [["Specialization", "Total", "Placed", "Not Placed", "Placement Rate", "Avg CGPA"]]
        for r in bundle["placement"]["by_specialization"]:
            spec_tbl_data.append([
                r["specialization"],
                r["total_students"],
                r["placed_count"],
                r["not_placed_count"],
                f"{r['placement_percentage']}%",
                r["avg_cgpa"],
            ])
        story.append(_styled_table(spec_tbl_data, col_widths=[1.8 * inch, 0.9 * inch, 0.9 * inch, 1.0 * inch, 1.35 * inch, 1.2 * inch]))
    elif report_type == "academic":
        acad_tbl_data = [["Academic Band", "Total", "Placed", "Not Placed", "Placement Rate", "Avg CGPA"]]
        for r in bundle["placement"]["by_academic_performance"]:
            acad_tbl_data.append([
                r["performance_band"],
                r["total_students"],
                r["placed_count"],
                r["not_placed_count"],
                f"{r['placement_percentage']}%",
                r["avg_cgpa"],
            ])
        story.append(_styled_table(acad_tbl_data, col_widths=[1.8 * inch, 0.9 * inch, 0.9 * inch, 1.0 * inch, 1.35 * inch, 1.2 * inch]))
    elif report_type == "salary":
        sal_tbl_data = [["Specialization", "Placed", "Avg (LPA)", "Median (LPA)", "Min (LPA)", "Max (LPA)"]]
        for r in bundle["salary"]["by_specialization"]:
            sal_tbl_data.append([
                r["specialization"],
                r["placed_students"],
                r["avg_salary_lpa"],
                r.get("median_salary_lpa", "—"),
                r["min_salary_lpa"],
                r["max_salary_lpa"],
            ])
        story.append(_styled_table(sal_tbl_data, col_widths=[1.8 * inch, 0.9 * inch, 1.1 * inch, 1.15 * inch, 1.1 * inch, 1.1 * inch]))
    else:
        # ML breakdown summary table
        if ml.get("trained"):
            story.append(Paragraph(f"Selected Model: <b>{ml['best_model_name']}</b> (excluded post-placement fields: {', '.join(ml.get('excluded_leakage_fields', []))}).", body_style))
        else:
            story.append(Paragraph("Machine learning models have not been trained yet.", body_style))

    # 6. Key Findings
    story.append(Paragraph("5. Key Findings", section_style))
    all_insights = [
        *bundle["placement"].get("key_insights", []),
        *[
            {
                "factor": i["topic"],
                "title": i["title"],
                "observation": i["observation"],
            }
            for i in bundle["salary"].get("salary_insights", [])
        ],
    ]
    for ins in all_insights[:6]:
        story.append(
            Paragraph(
                f"<b>[{ins['factor']}] {ins['title']}:</b> {ins['observation']}",
                body_style,
            )
        )

    # 7. Machine Learning Evaluation Metrics
    story.append(Paragraph("6. Machine Learning Evaluation Metrics", section_style))
    if ml.get("trained"):
        story.append(
            Paragraph(
                f"Best Performing Model: <b>{ml['best_model_name']}</b> | "
                f"Split: {ml['dataset_summary']['train_records']} train / {ml['dataset_summary']['test_records']} stratified test rows | "
                f"Leakage Excluded: {', '.join(ml.get('excluded_leakage_fields', []))}.",
                body_style,
            )
        )
        ml_tbl_data = [["Model", "Accuracy", "Precision", "Recall", "F1-Score", "5-Fold CV F1"]]
        for m in ml.get("models_comparison", []):
            ml_tbl_data.append([
                f"{m['model_name']}{' (Best)' if m['model_name'] == ml['best_model_name'] else ''}",
                f"{m['accuracy'] * 100:.2f}%",
                f"{m['precision'] * 100:.2f}%",
                f"{m['recall'] * 100:.2f}%",
                f"{m['f1_score'] * 100:.2f}%",
                f"{m['cv_f1_mean'] * 100:.2f}%" if m.get("cv_f1_mean") is not None else "—",
            ])
        story.append(_styled_table(ml_tbl_data, col_widths=[1.85 * inch, 1.0 * inch, 1.0 * inch, 1.0 * inch, 1.1 * inch, 1.2 * inch]))

        ml_chart_buf = _render_chart_ml_comparison(ml)
        if ml_chart_buf is not None:
            story.append(Spacer(1, 8))
            story.append(Image(ml_chart_buf, width=6.9 * inch, height=2.3 * inch))
    else:
        story.append(
            Paragraph(
                "No trained Scikit-learn model found yet. Train the placement classifiers on the Placement Prediction page to include evaluation metrics in PDF exports.",
                body_style,
            )
        )

    doc.build(story, onFirstPage=_add_page_number, onLaterPages=_add_page_number)
    buf.seek(0)
    filename = f"{report_type}_campus_placement_report.pdf"
    return buf.getvalue(), filename

