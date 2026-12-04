-- Every quarter (and Date's blank row): HASONEVALUE(Product[Product]) is false with no product
-- filtered (every product and the blank row), so the IF is blank.
WITH q AS (SELECT Quarter FROM "Date" UNION SELECT NULL),
     one AS (SELECT count(*) = 1 AS b FROM (SELECT Product FROM Product UNION SELECT NULL))
SELECT q.Quarter, CASE WHEN one.b THEN (SELECT avg(Quantity) FROM Sales) END FROM q, one
