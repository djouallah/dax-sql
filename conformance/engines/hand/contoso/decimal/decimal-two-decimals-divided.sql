-- Red sales over all sales (two fixed decimals: a double), and red sales plus 1/3 (a double).
WITH t AS (
  SELECT sum(s.Amount) FILTER (WHERE p.Color = 'Red') AS red, sum(s.Amount) AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT red::DOUBLE / amt::DOUBLE, red::DOUBLE + 1.0::DOUBLE / 3 FROM t
