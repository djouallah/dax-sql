-- DISTINCTCOUNT(date) per (Storage, date) pair that has rows
SELECT d.Storage, f.date, count(DISTINCT f.date) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID
GROUP BY d.Storage, f.date
