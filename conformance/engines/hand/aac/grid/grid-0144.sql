SELECT Renewable, sum(StorageMWh) AS v FROM dim_duid WHERE coalesce(Plant, '') <> 'ROOFTOP_NSW1' GROUP BY Renewable
