-- ROLLUPADDISSUBTOTAL: each Renewable value, then the total (Renewable blank) last.
SELECT Renewable, count(*) FROM dim_duid GROUP BY ROLLUP (Renewable)
ORDER BY GROUPING(Renewable), Renewable NULLS FIRST
