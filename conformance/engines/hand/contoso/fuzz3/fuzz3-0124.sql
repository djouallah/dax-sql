-- Returns do not reach Customer: every city (blank row included) has all returns; TOPN 1 keeps the ties.
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
r AS (SELECT c.City, coalesce((SELECT sum(ReturnQty) FROM Returns), 0) AS m0 FROM c)
SELECT * FROM r WHERE m0 = (SELECT min(m0) FROM r)
