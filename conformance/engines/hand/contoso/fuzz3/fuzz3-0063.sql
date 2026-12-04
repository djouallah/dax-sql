-- TOTALYTD with no date filter: the last date's year, from its start.
WITH y AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN make_date(year((SELECT max("Date") FROM "Date")), 1, 1) AND (SELECT max("Date") FROM "Date"))
SELECT pr.Price, (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Price IS NOT DISTINCT FROM pr.Price AND s.OrderDate IN (SELECT "Date" FROM y))
FROM (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL) pr
