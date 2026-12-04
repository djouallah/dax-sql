-- INDEX 1 of ALL(Customer[Country]) ascending is Customer's blank row: no country, so the distinct
-- count is 0; Inventory is not filtered by Customer. Years kept when 2 * v + MIN(On Hand) > 100.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
v AS (SELECT count(DISTINCT Country) FILTER (WHERE Country IS NULL) AS v FROM Customer),
k AS (SELECT count(*) AS n FROM y, v WHERE v.v * 2 + (SELECT min("On Hand") FROM Inventory) > 100)
SELECT NULLIF(n, 0) FROM k
