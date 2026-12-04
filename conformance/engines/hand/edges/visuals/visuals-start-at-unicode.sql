-- Sales Amount per Customer name (customers with no sales dropped), from 'Łukasz' on in Power BI's
-- order of text: case and accents ignored at first (Ł with L), so Łukasz Żółć and the names after it
WITH a AS (
  SELECT c.Customer, SUM(s.Quantity * s."Unit Price") AS amount
  FROM Sales AS s LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
  GROUP BY c.Customer
  HAVING SUM(s.Quantity * s."Unit Price") IS NOT NULL
), k AS (
  SELECT *, strip_accents(replace(replace(lower(Customer), 'ł', 'l'), 'ø', 'o')) AS key FROM a
)
SELECT Customer, amount FROM k
WHERE key >= strip_accents(replace(lower('Łukasz'), 'ł', 'l'))
ORDER BY key, Customer
