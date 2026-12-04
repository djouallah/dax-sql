-- distinct product names (the NULL name merged with the blank row), by name: the first three
WITH r AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
o AS (SELECT *, row_number() OVER (ORDER BY Product NULLS FIRST) AS n FROM r)
SELECT Product, Product IS NULL, length(Product) FROM o WHERE n <= 3 ORDER BY n
