-- Blue products only. Per month and category: the smallest, over cities, of sales by ship date plus
-- the orders (quantity over 1000) or the best customer's sales; the rank of the returns among prices
-- when the category's blue products have one price.
WITH m AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
cat AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
pr AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
bp AS (SELECT p.*, c.Category FROM Product p JOIN Category c ON c.CategoryKey = p.CategoryKey WHERE p.Color = 'Blue'),
sf AS (SELECT s.*, cu.Customer, cu.City, bp.Category, o.Month AS OMonth, sh.Month AS SMonth
       FROM Sales s JOIN bp ON bp.ProductKey = s.ProductKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
       JOIN "Date" o ON o."Date" = s.OrderDate JOIN "Date" sh ON sh."Date" = s.ShipDate),
rf AS (SELECT x.*, bp.Category, bp.Price, d.Month FROM Returns x JOIN bp ON bp.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"),
pc AS (
  SELECT m.Month, cat.Category, ci.City,
         (SELECT sum(Amount) FROM sf WHERE SMonth = m.Month AND sf.Category = cat.Category AND sf.City = ci.City) AS ship,
         (SELECT sum(Qty) FROM sf WHERE OMonth = m.Month AND sf.Category = cat.Category AND sf.City = ci.City) AS qty,
         (SELECT nullif(count(*), 0) FROM sf WHERE OMonth = m.Month AND sf.Category = cat.Category AND sf.City = ci.City) AS orders,
         (SELECT max(t) FROM (SELECT sum(Amount) AS t FROM sf WHERE OMonth = m.Month AND sf.Category = cat.Category AND sf.City = ci.City GROUP BY Customer)) AS best
  FROM m, cat, ci),
pv AS (SELECT Month, Category, CASE WHEN coalesce(qty, 0) > 1000 THEN orders ELSE best END AS x, ship FROM pc),
m0 AS (SELECT Month, Category, min(CASE WHEN ship IS NULL AND x IS NULL THEN NULL ELSE coalesce(ship, 0) + coalesce(x, 0) END) AS m0
       FROM pv GROUP BY ALL),
rk AS (
  SELECT m.Month, cat.Category,
         (SELECT count(DISTINCT Price) FROM bp WHERE bp.Category = cat.Category) AS np,
         coalesce((SELECT sum(ReturnQty) FROM rf WHERE rf.Month = m.Month AND rf.Category = cat.Category), 0) AS cur
  FROM m, cat),
m1 AS (
  SELECT rk.Month, rk.Category,
         CASE WHEN np = 1 THEN 1 + (SELECT count(*) FROM pr
               WHERE coalesce((SELECT sum(ReturnQty) FROM rf WHERE rf.Month = rk.Month AND rf.Category = rk.Category AND rf.Price = pr.Price), 0) > rk.cur) END AS m1
  FROM rk)
SELECT m0.Month, m0.Category, m0.m0, m1.m1
FROM m0 JOIN m1 ON m1.Month IS NOT DISTINCT FROM m0.Month AND m1.Category IS NOT DISTINCT FROM m0.Category
WHERE m0.m0 IS NOT NULL OR m1.m1 IS NOT NULL
