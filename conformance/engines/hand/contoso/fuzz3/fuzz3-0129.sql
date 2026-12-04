-- Each color by each month (blank rows included): the color's sales over all sales of the month
-- (ALLEXCEPT(Product, Category) clears the color, keeps the month).
WITH c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
s AS (SELECT p.Color, d."Month", s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate)
SELECT c.Color, m."Month",
  (SELECT sum(Amount) FROM s WHERE s.Color = c.Color AND s."Month" = m."Month")::DOUBLE
  / nullif((SELECT sum(Amount) FROM s WHERE s."Month" = m."Month"), 0) AS m0
FROM c, m
