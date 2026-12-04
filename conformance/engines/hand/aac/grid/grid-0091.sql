-- blank latitude is 0 (>= -32.3714 holds); blank Classification is ''
SELECT Classification, sum(StorageMWh) AS v FROM dim_duid
WHERE coalesce(latitude, 0) >= -32.3714 OR coalesce(Classification, '') = 'Scheduled'
GROUP BY Classification
