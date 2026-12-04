-- SUMX over colors of DIVIDE(sales * 2, 22): a fixed decimal divided by a whole number is a fixed
-- decimal, each share rounded to 4 places before the sum.
WITH c AS (
  SELECT p.Color, sum(s.Amount) AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY p.Color)
SELECT sum(round(amt * 2 / 22, 4))::DECIMAL(19, 4) FROM c
