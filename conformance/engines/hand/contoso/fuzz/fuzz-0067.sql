-- Per customer (with its blank row): the products (no date or customer reaches Product); a rank of a
-- rank of an expression with no context transition, the same for every row: 1.
WITH custs AS (SELECT Customer FROM Customer UNION ALL SELECT NULL),
     e AS (SELECT max(ReturnQty) * 2 + min(ReturnQty) AS v FROM Returns),
     inner_rank AS (SELECT 1 + (SELECT count(DISTINCT e2.v) FROM (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL) q, e e2, e WHERE e2.v > e.v) AS r),
     outer_rank AS (SELECT 1 + (SELECT count(*) FROM (SELECT Category FROM Category UNION ALL SELECT NULL) c, inner_rank i2, inner_rank i WHERE i2.r > i.r) AS r)
SELECT u.Customer, (SELECT count(*) FROM Product), (SELECT r FROM outer_rank)
FROM custs u
