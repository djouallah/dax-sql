-- SAMPLE(3) of VALUES(Product[Name]) (blank row included) ordered by name: evenly spaced rows, first and last kept.
WITH v AS (SELECT Name FROM Product UNION SELECT NULL),
o AS (SELECT Name, row_number() OVER (ORDER BY Name NULLS FIRST) - 1 AS i, count(*) OVER () AS n FROM v)
SELECT Name FROM o WHERE i IN (SELECT round(k * (n - 1) / (3 - 1)) FROM range(0, 3) r(k)) ORDER BY Name NULLS FIRST
