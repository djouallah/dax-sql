SELECT DUID, round(avg(price), 4) AS v FROM fct_summary WHERE cutoff = TIMESTAMP '2026-08-10 04:00:00' GROUP BY DUID
