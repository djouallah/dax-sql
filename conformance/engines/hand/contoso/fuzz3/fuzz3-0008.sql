-- The three months to 2023-12-22 replace the year's filter: each year's share of category there; the top one.
WITH p AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2023-12-22' - INTERVAL 3 MONTH AND "Date" <= DATE '2023-12-22'),
f AS (SELECT s.Amount, pr.CategoryKey FROM Sales s JOIN Product pr ON pr.ProductKey = s.ProductKey WHERE s.OrderDate IN (SELECT * FROM p)),
v AS (SELECT (SELECT sum(Amount) FROM f) / nullif((SELECT sum(Amount) FROM f), 0) AS m0),
y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL)
SELECT y.Year, v.m0 FROM y, v QUALIFY rank() OVER (ORDER BY v.m0 DESC NULLS LAST, y.Year ASC NULLS FIRST) <= 1
