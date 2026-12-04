-- TOPN(5, ADDCOLUMNS(VALUES(Country[Country]), COUNTROWS(UNION(VALUES(Product[Product]) x2))),
-- [m0], DESC, Country, ASC): Product's names with its blank row, twice; the first five countries.
WITH v AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
n AS (SELECT 2 * count(*) AS n FROM (SELECT DISTINCT Product FROM Product UNION SELECT NULL)),
r AS (SELECT v.Country, n.n AS m0, row_number() OVER (ORDER BY n.n DESC, lower(v.Country) ASC NULLS FIRST) AS rn FROM v, n)
SELECT Country, m0 FROM r WHERE rn <= 5
