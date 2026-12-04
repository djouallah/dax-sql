-- x / BLANK: blank when x is blank, NaN when 0, else infinity
WITH g AS (SELECT date, round(sum(solar_curtailed) / 12, 4)::DOUBLE AS n, round(sum(wind_available) / 12, 4)::DOUBLE AS d
           FROM fct_region GROUP BY date)
SELECT date,
  CASE WHEN n IS NULL AND (d IS NULL OR d = 0) THEN NULL
       WHEN d IS NULL OR d = 0 THEN (CASE WHEN n = 0 THEN 'nan'::DOUBLE WHEN n > 0 THEN 'inf'::DOUBLE ELSE '-inf'::DOUBLE END)
       ELSE coalesce(n, 0) / d END AS r
FROM g
