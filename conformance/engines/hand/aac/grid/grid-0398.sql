-- wind available / wind curtailed per date; 0 curtailed -> BLANK divisor
WITH g AS (SELECT "date", round(sum(wind_available) / 12, 4) AS a, round(sum(wind_curtailed) / 12, 4) AS c FROM fct_region GROUP BY "date")
SELECT "date",
  CASE WHEN a IS NULL AND (c IS NULL OR c = 0) THEN NULL
       ELSE coalesce(a, 0)::DOUBLE / (CASE WHEN c = 0 THEN NULL ELSE c END) END AS r
FROM g
