SELECT Classification, sum(RegCapMW) AS v FROM dim_duid
WHERE coalesce(Classification, '') <> 'Scheduled' AND Plant IS NOT NULL AND Plant <> '' GROUP BY Classification
