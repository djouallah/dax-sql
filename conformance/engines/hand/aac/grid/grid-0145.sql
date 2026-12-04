-- blank RegCapMW compares as 0
SELECT Renewable, count(*) AS v FROM dim_duid
WHERE coalesce(DUID, '') <> 'LYA1' AND coalesce(RegCapMW, 0) = 365 GROUP BY Renewable
