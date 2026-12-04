-- a blank or zero storage sum is a BLANK divisor: x / BLANK is infinity
SELECT Storage,
       CASE WHEN sum(StorageMWh) IS NULL OR sum(StorageMWh) = 0 THEN 'Infinity'::DOUBLE
            ELSE count(*)::DOUBLE / sum(StorageMWh) END AS r
FROM dim_duid GROUP BY Storage
