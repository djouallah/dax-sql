SELECT date, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY date ORDER BY v DESC NULLS LAST, date NULLS FIRST
