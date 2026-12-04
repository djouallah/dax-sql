-- each unit, then the total (blank DUID) last
SELECT DUID, count(*) AS v FROM dim_duid GROUP BY ROLLUP (DUID) ORDER BY DUID IS NULL, DUID
