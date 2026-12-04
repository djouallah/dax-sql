-- Per cutoff: Registered MW of the units (each once) that have fct_summary rows at that cutoff.
WITH k AS (SELECT DISTINCT f.cutoff, f.DUID FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID)
SELECT k.cutoff, sum(u.RegCapMW) FROM k JOIN dim_duid u ON u.DUID = k.DUID GROUP BY k.cutoff
