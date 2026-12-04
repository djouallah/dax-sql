-- BLANK / n stays blank
SELECT Renewable, CAST(sum(StorageMWh) AS DOUBLE) / count(*) AS r FROM dim_duid GROUP BY Renewable
