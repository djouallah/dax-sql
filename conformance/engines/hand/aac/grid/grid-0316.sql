-- BLANK * 2 = BLANK, BLANK + 1 = 1, COALESCE(BLANK, 0) = 0
SELECT date, round(sum(wind_curtailed) / 12, 4) * 2 AS a, coalesce(round(sum(wind_curtailed) / 12, 4), 0) + 1 AS b, coalesce(round(sum(wind_curtailed) / 12, 4), 0) AS c
FROM fct_region GROUP BY date
