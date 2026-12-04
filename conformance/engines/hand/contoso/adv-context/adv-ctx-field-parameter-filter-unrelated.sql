-- The field parameter's rows (from its DAX table constructor), unrelated to Sales: every row the total;
-- COUNTROWS(Fields) sees the row's filter.
WITH f(Fields, "Fields Order") AS (VALUES ('Sales', 0), ('Quantity', 1), ('Color', 2))
SELECT g.Fields, g."Fields Order", (SELECT SUM(Amount) FROM Sales),
  (SELECT COUNT(*) FROM f WHERE f.Fields = g.Fields AND f."Fields Order" = g."Fields Order")
FROM f g ORDER BY g."Fields Order"
