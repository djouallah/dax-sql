-- per time plus a grand total (time blank) last
SELECT "time", round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY ROLLUP ("time")
ORDER BY "time" IS NULL, "time"
