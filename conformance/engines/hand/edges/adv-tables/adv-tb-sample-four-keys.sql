-- four product keys spread evenly over the ordered keys, first and last included
WITH k AS (SELECT ProductKey, row_number() OVER (ORDER BY ProductKey) - 1 AS i, count(*) OVER () AS n FROM Product)
SELECT ProductKey FROM k
WHERE i IN (SELECT CAST(round(j * (n - 1) / 3.0) AS BIGINT) FROM range(4) t(j))
ORDER BY ProductKey
