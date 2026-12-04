SELECT Renewable, count(*) AS v FROM dim_duid GROUP BY Renewable HAVING sum(RegCapMW) IS NOT NULL
