-- Amount > 100 and red: ALL(Qty) keeps both; ALL(Sales) clears its expanded table; ALLEXCEPT keeps Amount only.
WITH s AS (SELECT s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT
  (SELECT SUM(Amount) FROM s WHERE Amount > 100 AND Color = 'Red'),
  (SELECT SUM(Amount) FROM s WHERE Amount > 100 AND Color = 'Red'),
  (SELECT SUM(Amount) FROM s),
  (SELECT SUM(Amount) FROM s WHERE Amount > 100)
