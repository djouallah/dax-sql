-- No Currency filter, so SELECTEDVALUE(Currency) is blank (several currencies) and m0 is
-- COUNTROWS(UNION(VALUES(Month), VALUES(Month))) = 2 * (months + Date's blank row) for each category
-- and Category's blank row. TOPN 4 by m0 ASC keeps every tie.
WITH c AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
r AS (SELECT Category, 2 * ((SELECT count(DISTINCT Month) FROM "Date") + 1) AS m0 FROM c)
SELECT Category, m0 FROM r
WHERE m0 <= (SELECT m0 FROM r ORDER BY m0 ASC LIMIT 1 OFFSET 3)
