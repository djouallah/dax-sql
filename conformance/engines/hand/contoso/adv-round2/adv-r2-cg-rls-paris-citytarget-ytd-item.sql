-- Role Paris: CityTarget seen through Customer (Paris only); Sales in 2024 by item: Current and YTD
-- (the year), PY (2023); the target ignores dates.
WITH ps AS (SELECT s.Amount, d.Year FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            JOIN "Date" d ON d.Date = s.OrderDate),
ct AS (SELECT * FROM CityTarget WHERE City IN (SELECT City FROM Customer WHERE City = 'Paris')),
items AS (SELECT * FROM (VALUES ('Current', 0, 2024), ('YTD', 1, 2024), ('PY', 2, 2023)) t(item, ord, yr)),
r AS (SELECT ct.City, i.item, i.ord, (SELECT sum(Target) FROM ct c2 WHERE c2.City = ct.City) AS target,
        (SELECT sum(Amount) FROM ps WHERE ps.Year = i.yr) AS sales
      FROM (SELECT DISTINCT City FROM ct) ct, items i)
SELECT City, item, ord, target, sales FROM r WHERE target IS NOT NULL OR sales IS NOT NULL ORDER BY City, ord
