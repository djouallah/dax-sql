-- [Average MW] = AVERAGE(fct_summary[mw]) per fct_summary time and DUID, over the rows of 2026-08-11
-- whose mw is 1 or more either way. dim_duid[Region] = "SA1" keeps that region's units. Groups with no row have no answer.
SELECT f.time, f.DUID, avg(f.mw)
FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
WHERE f.date = DATE '2026-08-11' AND (f.mw >= 1 OR f.mw <= -1) AND u.Region = 'SA1'
GROUP BY f.time, f.DUID
