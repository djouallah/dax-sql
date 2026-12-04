SELECT Renewable, sum(RegCapMW) AS v FROM dim_duid WHERE CO2eFactor IS NULL GROUP BY Renewable
