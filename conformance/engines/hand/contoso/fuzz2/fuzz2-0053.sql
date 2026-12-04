-- The rank, among the prices, of the smallest return tripled: the same value for every price (no
-- measure, no context transition), so 1.
WITH v AS (SELECT min(ReturnQty) * 2 + min(ReturnQty) AS v FROM Returns),
vals AS (SELECT DISTINCT v.v FROM (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL) p, v)
SELECT 1 + (SELECT count(*) FROM vals WHERE coalesce(vals.v, 0) > coalesce(v.v, 0)) FROM v
