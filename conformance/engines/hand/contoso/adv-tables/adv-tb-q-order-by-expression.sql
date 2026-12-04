-- VALUES(Product[Name]) with Product's blank row (one side of sales_product), ordered by the name's length desc, then name.
WITH v AS (SELECT Name FROM Product UNION SELECT NULL)
SELECT Name FROM v ORDER BY coalesce(length(Name), 0) DESC, Name NULLS FIRST
