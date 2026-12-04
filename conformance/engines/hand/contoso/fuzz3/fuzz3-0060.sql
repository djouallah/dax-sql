-- DISTINCTCOUNT(Product[Name]) does not depend on the quarter (Date does not reach Product): every quarter
-- (blank row included) ties, all kept by TOPN.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT q.Quarter, (SELECT count(DISTINCT Name) FROM Product) AS m0 FROM q)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
