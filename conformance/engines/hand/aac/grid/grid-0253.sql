SELECT DUID, round(avg(price), 4) AS v FROM fct_summary
WHERE date < DATE '2026-08-05' AND time = 1200 GROUP BY DUID
