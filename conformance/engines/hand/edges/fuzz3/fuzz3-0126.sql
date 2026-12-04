-- TOPN(4, SUMMARIZECOLUMNS(Customer[City], m0), [m0], ASC): City does not reach StoreProfile, so
-- SELECTEDVALUE(Format) is blank and m0 is COUNTROWS(UNION(VALUES(Month), VALUES(Month))) (Date
-- unfiltered, with its blank row). Cities: Customer's and its blank row. TOPN keeps the ties.
WITH sel AS (SELECT CASE WHEN count(*) = 1 THEN max(Format) END AS f FROM (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL)),
c AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
r AS (
  SELECT c.City, CASE WHEN (SELECT f FROM sel) = 'Flagship' THEN error('not written') ELSE 2 * ((SELECT count(DISTINCT Month) FROM "Date") + 1) END AS m0
  FROM c
)
SELECT City, m0 FROM r WHERE m0 <= (SELECT m0 FROM r ORDER BY m0 LIMIT 1 OFFSET 3)
