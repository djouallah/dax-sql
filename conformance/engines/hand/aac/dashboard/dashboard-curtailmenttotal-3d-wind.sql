-- ROW over the range and fuel Wind: [Wind and solar curtailed MWh] = SUM(curtailed_mwh) and
-- [Wind and solar curtailment rate] = DIVIDE(100 * curtailed, available), blank on a blank or zero
-- denominator. ROW keeps its one row even when the values are blank.
WITH s AS (
  SELECT sum(curtailed_mwh) AS cur, sum(available_mwh) AS av
  FROM fct_curtailment_region
  WHERE date >= DATE '2026-08-09' AND date <= DATE '2026-08-11' AND fuel = 'Wind')
SELECT cur, CASE WHEN av IS NULL OR av = 0 THEN NULL ELSE 100 * CAST(coalesce(cur, 0) AS DOUBLE) / CAST(av AS DOUBLE) END
FROM s
