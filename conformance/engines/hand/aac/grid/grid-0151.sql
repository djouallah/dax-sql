SELECT Renewable, count(*) AS v FROM dim_duid GROUP BY Renewable ORDER BY v DESC, Renewable NULLS FIRST
