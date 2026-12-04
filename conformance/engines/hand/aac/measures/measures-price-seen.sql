SELECT d.Region, round(avg(s.price), 4) FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
WHERE s.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13'
GROUP BY ALL HAVING avg(s.price) IS NOT NULL
