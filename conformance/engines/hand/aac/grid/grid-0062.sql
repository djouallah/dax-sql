-- latitude not blank and NOT(Storage = TRUE): a blank Storage passes
SELECT Storage, count(*) AS v FROM dim_duid WHERE latitude IS NOT NULL AND Storage IS NOT TRUE GROUP BY Storage
