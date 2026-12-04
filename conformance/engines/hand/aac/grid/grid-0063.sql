SELECT Storage, sum(RegCapMW) AS v FROM dim_duid
WHERE Owner IS NULL OR Owner = '' OR State = 'Western Australia' GROUP BY Storage
