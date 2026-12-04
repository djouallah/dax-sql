-- blank date <> the date, blank price is 0
SELECT date, count(DISTINCT date) + CASE WHEN count(*) > count(date) THEN 1 ELSE 0 END AS v FROM fct_summary
WHERE (date IS NULL OR date <> DATE '2026-08-11') AND coalesce(price, 0) <> 105.52 GROUP BY date
