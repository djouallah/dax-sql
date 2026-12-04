-- distinct (Product, List Price) of Product and its blank row, by price then product (the
-- relation's other column breaks ties): the last three
WITH r AS (SELECT DISTINCT Product, "List Price" AS lp FROM Product UNION SELECT NULL, NULL),
o AS (SELECT *, row_number() OVER (ORDER BY lp DESC NULLS LAST, Product DESC NULLS LAST) AS n FROM r)
SELECT Product, lp FROM o WHERE n <= 3 ORDER BY n
