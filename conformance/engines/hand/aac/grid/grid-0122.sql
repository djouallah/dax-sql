-- FILTER keeps a DUID whose row count is not blank: every DUID with a row
SELECT DUID, sum(StorageMWh) AS v FROM dim_duid GROUP BY DUID HAVING count(*) IS NOT NULL
