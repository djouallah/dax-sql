SELECT "time", round(avg(mw), 4) AS v FROM fct_summary
WHERE coalesce(DUID, '') = 'ROOFTOP_SA1' OR coalesce("time", 0) <> 1200 GROUP BY "time"
