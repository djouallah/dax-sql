-- Per customer (the blank row included), its dense rank among the customers, a blank first.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL)
SELECT Customer, dense_rank() OVER (ORDER BY Customer ASC NULLS FIRST) FROM c
