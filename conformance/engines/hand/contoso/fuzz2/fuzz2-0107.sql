-- Per quarter, category and price (all sales is never blank: every combination): the distinct
-- customers when there are orders over 100, else 0; all sales twice plus the sales of year -1; all sales.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
cat AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
pr AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
sf AS (SELECT s.*, p.Price, c.Category, d.Quarter, d.Year FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN Category c ON c.CategoryKey = p.CategoryKey JOIN "Date" d ON d."Date" = s.OrderDate),
alls AS (SELECT sum(Amount) AS v FROM Sales),
v AS (
  SELECT q.Quarter, cat.Category, pr.Price,
         (SELECT nullif(count(*), 0) FROM sf WHERE sf.Quarter = q.Quarter AND sf.Category = cat.Category AND sf.Price = pr.Price AND sf.Amount > 100) AS bo,
         (SELECT sum(Amount) FROM sf WHERE sf.Quarter = q.Quarter AND sf.Category = cat.Category AND sf.Price = pr.Price AND sf.Year = -1) AS amt
  FROM q, cat, pr)
SELECT Quarter, Category, Price,
       CASE WHEN bo IS NULL THEN 0 ELSE (SELECT count(DISTINCT Customer) FROM Customer) END,
       round(alls.v * 2 + coalesce(amt, 0), 2),
       alls.v
FROM v, alls
