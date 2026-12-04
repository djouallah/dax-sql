-- DISTINCTCOUNT counts a blank date as a value
SELECT DUID, count(DISTINCT date) + max(CASE WHEN date IS NULL THEN 1 ELSE 0 END) AS v
FROM fct_summary WHERE mw IN (524.002, 978.282) GROUP BY DUID
