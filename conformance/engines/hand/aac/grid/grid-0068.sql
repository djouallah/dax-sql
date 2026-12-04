SELECT Storage, count(*) AS v FROM dim_duid GROUP BY Storage ORDER BY v DESC NULLS LAST, Storage NULLS FIRST
