-- a blank longitude compares as 0, so it is kept
SELECT sum(RegCapMW) AS v FROM dim_duid WHERE coalesce(longitude, 0) <> 138.5283
