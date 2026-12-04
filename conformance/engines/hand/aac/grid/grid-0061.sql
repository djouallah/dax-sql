-- State <> "Tasmania": a blank State passes
SELECT Storage, sum(RegCapMW) AS v FROM dim_duid WHERE coalesce(State, '') <> 'Tasmania' GROUP BY Storage
