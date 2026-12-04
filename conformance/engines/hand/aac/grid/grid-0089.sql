-- NOT(MaxCapMW = 432): a blank MaxCapMW passes
SELECT Classification, count(*) AS v FROM dim_duid WHERE MaxCapMW IS DISTINCT FROM 432 GROUP BY Classification
