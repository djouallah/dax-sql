-- DISTINCTCOUNT counts a blank date as a value
SELECT nullif(count(DISTINCT date) + max(CASE WHEN date IS NULL THEN 1 ELSE 0 END), 0) AS v FROM fct_summary
