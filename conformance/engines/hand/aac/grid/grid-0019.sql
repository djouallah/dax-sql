-- fct_summary rows whose DUID is in dim_duid (not the blank row); AVERAGE of a decimal: 4 places
SELECT d.Storage, round(avg(f.price), 4) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY d.Storage
