-- SUMMARIZECOLUMNS(Customer, Name, s): pairs with sales (unmatched keys under the blank rows); per customer the top s, then name.
WITH s AS (
  SELECT c.Customer, p.Name, sum(s.Amount) AS s
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY ALL),
r AS (SELECT *, row_number() OVER (PARTITION BY Customer ORDER BY s DESC NULLS LAST, Name ASC NULLS FIRST) AS i FROM s)
SELECT Customer, Name, s FROM r WHERE i = 1
