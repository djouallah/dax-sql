-- TOPN(2.5) of VALUES(Product[Name]) (blank row included) by name ascending: the count rounded.
WITH v AS (SELECT Name FROM Product UNION SELECT NULL),
o AS (SELECT Name, row_number() OVER (ORDER BY Name NULLS FIRST) AS i FROM v)
SELECT Name FROM o WHERE i <= round(2.5) ORDER BY Name NULLS FIRST
