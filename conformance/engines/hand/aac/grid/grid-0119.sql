-- blank Storage = TRUE is false
SELECT DUID, sum(RegCapMW) AS v FROM dim_duid
WHERE NOT coalesce(Storage = TRUE, false) OR coalesce(DUID, '') <> ''
GROUP BY DUID
