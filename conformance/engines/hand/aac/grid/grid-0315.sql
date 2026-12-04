-- per date and the total (date blank), blank dates last
SELECT date, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY ROLLUP (date)
ORDER BY date IS NULL, date, grouping(date)
