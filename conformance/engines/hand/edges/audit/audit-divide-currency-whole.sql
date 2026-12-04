-- Fixed decimal divided by a whole number stays a fixed decimal (four places).
WITH p AS (SELECT max("List Price") AS lp FROM Product)
SELECT CAST(lp / 2 AS DECIMAL(18,4)),
       CAST((CAST(lp / 1 AS DECIMAL(18,4)) - floor(lp)) * 10000 AS BIGINT)
FROM p
