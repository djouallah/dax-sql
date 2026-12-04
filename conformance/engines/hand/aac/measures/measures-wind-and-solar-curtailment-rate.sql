-- [Wind and solar curtailment rate] = DIVIDE(100 * curtailed, available) per dim_calendar[date] from
-- 2026-08-07 to 2026-08-13; DIVIDE by blank or 0 is blank, and blank rows are dropped.
WITH s AS (
  SELECT c.date, sum(r.curtailed_mwh) AS cur, sum(r.available_mwh) AS av
  FROM dim_calendar c
  JOIN fct_curtailment_region r ON r.date = c.date
  WHERE c.date >= DATE '2026-08-07' AND c.date <= DATE '2026-08-13'
  GROUP BY c.date)
SELECT date, 100 * CAST(cur AS DOUBLE) / CAST(av AS DOUBLE)
FROM s
WHERE cur IS NOT NULL AND av IS NOT NULL AND av <> 0
