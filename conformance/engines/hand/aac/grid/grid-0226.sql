SELECT "time", round(avg(price), 4) AS v FROM fct_summary
WHERE mw IN (497.459, 2.965) AND mw >= 0.513 GROUP BY "time"
