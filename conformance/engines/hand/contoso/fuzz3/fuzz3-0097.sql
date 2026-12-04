-- Per Scale item x price (Product's blank row too): x2 doubles Avg Price, plus1 adds 1 (blank + 1 = 1).
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
a AS (SELECT pr.Price, (SELECT avg(p.Price) FROM Product p WHERE p.Price IS NOT DISTINCT FROM pr.Price) AS v FROM pr),
sc(sc) AS (VALUES ('x2'), ('plus1')),
r AS (SELECT sc.sc, a.Price, CASE sc.sc WHEN 'x2' THEN a.v * 2 ELSE coalesce(a.v, 0) + 1 END AS m0 FROM sc, a)
SELECT * FROM r WHERE m0 IS NOT NULL
