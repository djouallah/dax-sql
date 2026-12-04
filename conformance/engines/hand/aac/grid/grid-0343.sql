-- blank * 2 is blank, blank + 1 is 1
WITH g AS (SELECT date, round(sum(solar_curtailed) / 12, 4) AS m FROM fct_region GROUP BY date)
SELECT date, m * 2 AS a, coalesce(m, 0) + 1 AS b, coalesce(m, 0) AS c FROM g
