SELECT Renewable, sum(RegCapMW) AS a, sum(RegCapMW) AS b FROM dim_duid GROUP BY Renewable
