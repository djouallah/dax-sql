SELECT date, min(price) AS v FROM fct_region WHERE demand IN (6169.77, 1077.18) AND wind_curtailed IS NULL GROUP BY date
