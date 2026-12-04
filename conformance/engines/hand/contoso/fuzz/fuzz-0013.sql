-- City by quarter (blank rows included), Road Bike only: m0 is blank (an empty date range);
-- m1 = 2 * share of the bike in the cell's sales + the larger of its sales and its average price;
-- m2 = its quantity where it sold, else 0 (no returns of the bike).
WITH c AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
f AS (SELECT cu.City, d.Quarter, p.Name, s.Amount, s.Qty FROM Sales s
      JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate
      JOIN Product p ON p.ProductKey = s.ProductKey),
ap AS (SELECT avg(Price) AS v FROM Product WHERE Name = 'Road Bike'),
r AS (
  SELECT c.City, q.Quarter,
         (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Quarter = q.Quarter AND f.Name = 'Road Bike') AS bike,
         (SELECT sum(Amount) FROM f WHERE f.City = c.City AND f.Quarter = q.Quarter) AS alls,
         (SELECT sum(Qty) FROM f WHERE f.City = c.City AND f.Quarter = q.Quarter AND f.Name = 'Road Bike') AS qty,
         (SELECT max(Amount) FROM f WHERE f.City = c.City AND f.Quarter = q.Quarter AND f.Name = 'Road Bike') AS mx,
         (SELECT sum(Amount) FROM Sales) AS total,
         (SELECT min(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey WHERE p.Name = 'Road Bike') AS ret
  FROM c, q)
SELECT City, Quarter, NULL::BIGINT AS m0,
       coalesce(bike / nullif(alls, 0), 0) * 2
         + greatest(CASE WHEN (SELECT 1 FROM Product WHERE Name = 'Road Bike' AND Color = 'Red' LIMIT 1) = 1 THEN bike END, (SELECT v FROM ap)) AS m1,
       CASE WHEN (CASE WHEN mx > 1 THEN total ELSE ret END) IS NULL THEN 0 ELSE coalesce(qty, 0) END AS m2
FROM r
