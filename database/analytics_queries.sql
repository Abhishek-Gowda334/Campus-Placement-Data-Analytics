-- Campus Placement Analytics & Prediction System
-- Core SQL Analytics Queries across normalized tables:
-- students, academic_performance, skills, placement_details, salary_details

USE campus_placement_db;

-- 1. Overall Placement Percentage
SELECT
    COUNT(*) AS total_students,
    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
    SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
    ROUND(
        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
        2
    ) AS placement_percentage
FROM students s
INNER JOIN placement_details pd ON pd.student_id = s.id;

-- 2. Average CGPA (and academic percentages) of Placed and Non-Placed Students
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
GROUP BY pd.placement_status;

-- 3. Placement Percentage Based on Academic Performance (Degree % / CGPA Bands)
SELECT
    CASE
        WHEN ap.degree_percentage < 60 THEN 'Below 60% (< 6.0 CGPA)'
        WHEN ap.degree_percentage < 70 THEN '60% - 69.9% (6.0 - 6.9 CGPA)'
        WHEN ap.degree_percentage < 80 THEN '70% - 79.9% (7.0 - 7.9 CGPA)'
        ELSE '80%+ (8.0+ CGPA)'
    END AS performance_band,
    COUNT(*) AS total_students,
    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
    ROUND(
        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
        2
    ) AS placement_percentage
FROM academic_performance ap
INNER JOIN placement_details pd ON pd.student_id = ap.student_id
GROUP BY performance_band
ORDER BY MIN(ap.degree_percentage) ASC;

-- 4. Placement Percentage Based on Work Experience
SELECT
    sk.work_experience,
    COUNT(*) AS total_students,
    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
    SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
    ROUND(
        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
        2
    ) AS placement_percentage,
    ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa
FROM skills sk
INNER JOIN placement_details pd ON pd.student_id = sk.student_id
LEFT JOIN salary_details sd ON sd.placement_id = pd.id
GROUP BY sk.work_experience;

-- 5. Placement Percentage Based on Specialization
SELECT
    s.specialization,
    COUNT(*) AS total_students,
    SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) AS placed_count,
    SUM(CASE WHEN pd.placement_status = 'Not Placed' THEN 1 ELSE 0 END) AS not_placed_count,
    ROUND(
        100.0 * SUM(CASE WHEN pd.placement_status = 'Placed' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
        2
    ) AS placement_percentage
FROM students s
INNER JOIN placement_details pd ON pd.student_id = s.id
GROUP BY s.specialization
ORDER BY placement_percentage DESC;

-- 6. Average Salary by Specialization
SELECT
    s.specialization,
    COUNT(*) AS placed_students,
    ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
    ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
    ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa,
    ROUND(AVG(sd.salary), 0) AS avg_salary_inr
FROM students s
INNER JOIN placement_details pd ON pd.student_id = s.id
INNER JOIN salary_details sd ON sd.placement_id = pd.id
WHERE pd.placement_status = 'Placed' AND sd.salary_package_lpa IS NOT NULL
GROUP BY s.specialization
ORDER BY avg_salary_lpa DESC;

-- 7. Salary Comparison Between Placed Students (Brackets + Top Offers)
SELECT
    CASE
        WHEN sd.salary_package_lpa < 2.5 THEN 'Under 2.5 LPA'
        WHEN sd.salary_package_lpa < 3.0 THEN '2.5 - 2.99 LPA'
        WHEN sd.salary_package_lpa < 3.5 THEN '3.0 - 3.49 LPA'
        WHEN sd.salary_package_lpa < 4.0 THEN '3.5 - 3.99 LPA'
        ELSE '4.0+ LPA'
    END AS salary_bracket,
    COUNT(*) AS student_count,
    ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
    ROUND(AVG(sk.employability_test_percentage), 2) AS avg_etest_percentage
FROM salary_details sd
INNER JOIN placement_details pd ON pd.id = sd.placement_id
INNER JOIN academic_performance ap ON ap.student_id = sd.student_id
INNER JOIN skills sk ON sk.student_id = sd.student_id
WHERE pd.placement_status = 'Placed' AND sd.salary_package_lpa IS NOT NULL
GROUP BY salary_bracket
ORDER BY MIN(sd.salary_package_lpa) ASC;

-- 8. Relationship Between Academic Scores and Salary
SELECT
    CASE
        WHEN ap.degree_percentage < 60 THEN 'Below 60%'
        WHEN ap.degree_percentage < 70 THEN '60% - 69.9%'
        WHEN ap.degree_percentage < 80 THEN '70% - 79.9%'
        ELSE '80%+'
    END AS academic_band,
    COUNT(*) AS placed_students,
    ROUND(AVG(ap.cgpa), 2) AS avg_cgpa,
    ROUND(AVG(ap.mba_percentage), 2) AS avg_mba_percentage,
    ROUND(AVG(sd.salary_package_lpa), 2) AS avg_salary_lpa,
    ROUND(MIN(sd.salary_package_lpa), 2) AS min_salary_lpa,
    ROUND(MAX(sd.salary_package_lpa), 2) AS max_salary_lpa
FROM academic_performance ap
INNER JOIN placement_details pd ON pd.student_id = ap.student_id
INNER JOIN salary_details sd ON sd.placement_id = pd.id
WHERE pd.placement_status = 'Placed' AND sd.salary_package_lpa IS NOT NULL
GROUP BY academic_band
ORDER BY MIN(ap.degree_percentage) ASC;

