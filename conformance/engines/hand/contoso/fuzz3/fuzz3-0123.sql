-- Each category by each month (blank rows included): returned over quantity of that category and month.
WITH c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL)
SELECT c.Category, m."Month",
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN "Date" d ON d."Date" = r."Date"
     WHERE p.CategoryKey = c.CategoryKey AND d."Month" = m."Month")::DOUBLE
  / nullif((SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
     WHERE p.CategoryKey = c.CategoryKey AND d."Month" = m."Month"), 0) AS m0
FROM c, m
