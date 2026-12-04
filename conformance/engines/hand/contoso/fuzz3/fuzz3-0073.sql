-- Role Paris: Sales of Paris customers only. ADDCOLUMNS gives no context transition to AVERAGE: per color (blank row
-- included), [Red Sales] > 1000 or [Red Sales Kept] (measures: the color) not blank -> the average of all Paris sales,
-- else [Big Orders] of the color; top 3 desc, color asc. (a fixed decimal: 4 places)
WITH ps AS (SELECT s.*, p.Color FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris' JOIN Product p ON p.ProductKey = s.ProductKey),
colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
r AS (SELECT k.Color,
  CASE WHEN coalesce((SELECT sum(Amount) FROM ps WHERE Color = 'Red'), 0) > 1000
         OR (SELECT sum(Amount) FROM ps WHERE Color = 'Red' AND k.Color = 'Red') IS NOT NULL
       THEN (SELECT round(avg(Amount), 4) FROM ps)
       ELSE (SELECT NULLIF(count(*), 0) FROM ps WHERE ps.Color IS NOT DISTINCT FROM k.Color AND Amount > 100) END AS m0
  FROM colors k)
SELECT * FROM r ORDER BY m0 DESC NULLS LAST, Color ASC NULLS FIRST LIMIT 3
