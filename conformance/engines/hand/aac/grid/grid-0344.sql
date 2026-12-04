-- divisor: blank when the sum is 0; x / blank is x / 0 (infinite), blank / anything is blank
WITH g AS (SELECT date, CAST(min(price) AS DOUBLE) AS p, round(sum(wind_curtailed) / 12, 4) AS w FROM fct_region GROUP BY date)
SELECT date,
  CASE WHEN p IS NULL THEN NULL
       WHEN w IS NULL OR w = 0 THEN CASE WHEN p > 0 THEN 'Infinity'::DOUBLE WHEN p < 0 THEN '-Infinity'::DOUBLE ELSE 'NaN'::DOUBLE END
       ELSE p / w END AS r
FROM g
