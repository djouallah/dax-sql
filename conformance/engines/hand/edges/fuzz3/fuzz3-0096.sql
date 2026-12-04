-- per calculation item: 0 when the item's sales amount over DATESBETWEEN(1999-01-01, 2024-01-18) is
-- blank, else the item applied to [Quantity Or Zero] (never blank; the SWITCH's first two tests never hold)
WITH s AS (SELECT Quantity AS q, Quantity * "Unit Price" AS amt, CustomerKey AS ck, "Order Date" AS od, "Ship Date" AS sd FROM Sales),
dt AS (SELECT "Date" AS d FROM "Date"),
db AS (SELECT d FROM dt WHERE d BETWEEN DATE '1999-01-01' AND DATE '2024-01-18'),
db_py AS (SELECT d FROM dt WHERE d IN (SELECT d - INTERVAL 1 YEAR FROM db)),
db_ytd AS (SELECT d FROM dt WHERE d <= (SELECT MAX(d) FROM db) AND year(d) = year((SELECT MAX(d) FROM db))),
all_py AS (SELECT d FROM dt WHERE d IN (SELECT d - INTERVAL 1 YEAR FROM dt)),
all_ytd AS (SELECT d FROM dt WHERE year(d) = year((SELECT MAX(d) FROM dt))),
items AS (
  SELECT 'Current' AS item,
    (SELECT SUM(amt) FROM s WHERE od IN (SELECT d FROM db)) AS c,
    COALESCE((SELECT SUM(q) FROM s), 0) AS v
  UNION ALL SELECT 'PY',
    (SELECT SUM(amt) FROM s WHERE od IN (SELECT d FROM db_py)),
    COALESCE((SELECT SUM(q) FROM s WHERE od IN (SELECT d FROM all_py)), 0)
  UNION ALL SELECT 'YTD',
    (SELECT SUM(amt) FROM s WHERE od IN (SELECT d FROM db_ytd)),
    COALESCE((SELECT SUM(q) FROM s WHERE od IN (SELECT d FROM all_ytd)), 0)
  UNION ALL SELECT 'Shipped',
    (SELECT SUM(amt) FROM s WHERE sd IN (SELECT d FROM db)),
    COALESCE((SELECT SUM(q) FROM s), 0)
  UNION ALL SELECT 'Per Customer',
    (SELECT SUM(amt) / NULLIF(COUNT(DISTINCT ck), 0) FROM s WHERE od IN (SELECT d FROM db)),
    COALESCE((SELECT SUM(q) FROM s), 0)
)
SELECT item, CASE WHEN c IS NULL THEN 0 ELSE v END AS m0 FROM items
