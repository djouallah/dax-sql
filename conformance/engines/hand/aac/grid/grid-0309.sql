SELECT count(DISTINCT date) + CASE WHEN count(*) > count(date) THEN 1 ELSE 0 END AS v FROM fct_summary
WHERE coalesce(time, 0) <> 1900
