-- ROLLUPADDISSUBTOTAL: one row per Storage value and a grand total row (Storage blank), last
SELECT Storage, v FROM (
  SELECT Storage, sum(RegCapMW) AS v, grouping(Storage) AS g FROM dim_duid GROUP BY ROLLUP (Storage)
) ORDER BY g, Storage NULLS FIRST
