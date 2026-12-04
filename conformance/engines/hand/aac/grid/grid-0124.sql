-- DESC: blank sorts as the smallest, so last
SELECT DUID, sum(StorageMWh) AS v FROM dim_duid GROUP BY DUID ORDER BY v DESC NULLS LAST, DUID NULLS FIRST
