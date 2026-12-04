-- GEOMEANX of {-1, -4, 2, 2}: the real n-th root of the product (an error when the product is negative
-- and n even: IFERROR -1, ISERROR true)
WITH s AS (SELECT * FROM (VALUES (-1), (-4), (2), (2)) t(v)),
g AS (SELECT CASE WHEN count_if(v < 0) % 2 = 1 AND count(*) % 2 = 0 THEN NULL
                  ELSE CASE WHEN count_if(v < 0) % 2 = 1 THEN -1 ELSE 1 END * exp(avg(ln(abs(v)))) END AS g FROM s)
SELECT coalesce(g, -1), g IS NULL FROM g
