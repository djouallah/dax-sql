-- No quarter is selected: per price (blank row included), the rows of VALUES(Year) twice
-- (Year's blank row included; Product does not reach Date). TOPN 4 ascending keeps the ties.
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
y AS (SELECT count(*) AS n FROM (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL)),
r AS (SELECT pr.Price, 2 * y.n AS m0 FROM pr, y)
SELECT * FROM r WHERE m0 <= (SELECT max(m0) FROM (SELECT m0 FROM r ORDER BY m0 LIMIT 4))
