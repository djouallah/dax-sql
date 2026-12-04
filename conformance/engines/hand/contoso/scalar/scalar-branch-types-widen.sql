-- [Orders] is the count of all Sales rows; the year is 'multi' when Date has several years.
WITH o AS (SELECT count(*) AS n FROM Sales),
y AS (SELECT count(DISTINCT Year) AS n, min(Year) AS y FROM "Date")
SELECT CASE WHEN o.n > 100 THEN 1.0 ELSE 0.5 END::DOUBLE,
       CASE WHEN o.n > 100 THEN 1.0 WHEN o.n > 5 THEN 0.25 ELSE 0.5 END::DOUBLE,
       (8 - 2.5 * floor(8 / 2.5))::DOUBLE,
       CASE WHEN y.n = 1 THEN y.y::VARCHAR ELSE 'multi' END,
       'none'
FROM o, y
