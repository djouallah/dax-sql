-- a blank numerator divides to blank; units is never 0 in a group that has rows
SELECT Classification, CAST(sum(StorageMWh) AS DOUBLE) / nullif(count(*), 0) AS r FROM dim_duid GROUP BY Classification
