SELECT Classification, count(*) AS v FROM dim_duid GROUP BY Classification ORDER BY v DESC, Classification NULLS FIRST
