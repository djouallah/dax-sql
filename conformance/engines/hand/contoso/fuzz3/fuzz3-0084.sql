-- Each year (blank row too): no product filter, so HASONEVALUE(Name) is false unless Product has one name.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL)
SELECT Year, CASE WHEN (SELECT count(DISTINCT Name) + 1 FROM Product) = 1 THEN (SELECT avg(Qty) FROM Sales) END FROM y
