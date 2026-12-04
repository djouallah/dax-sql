-- Six product names selected, by Product[Product]: sales; its rank (skip and dense, a blank counting
-- as 0) among the selected names' sales; its rank among every name's sales (Product's names and its
-- blank row: the sales of keys no product has); its share of the selection's sales
WITH f AS (
  SELECT p.Product, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
allp AS (  -- every name with Product's blank row, and its sales
  SELECT g.Product, (SELECT SUM(amt) FROM f WHERE f.Product IS NOT DISTINCT FROM g.Product) AS sales
  FROM (SELECT DISTINCT Product FROM Product UNION SELECT NULL) AS g
),
sel AS (
  SELECT * FROM allp WHERE Product IN ('Twin A', 'Twin B', 'Gadget', 'Desk Fan ', 'Free Sample', 'Never Sold')
)
SELECT s.Product, s.sales,
  (SELECT COUNT(*) FROM sel AS o WHERE COALESCE(o.sales, 0) > COALESCE(s.sales, 0)) + 1,
  (SELECT COUNT(DISTINCT COALESCE(o.sales, 0)) FROM sel AS o WHERE COALESCE(o.sales, 0) > COALESCE(s.sales, 0)) + 1,
  (SELECT COUNT(*) FROM allp AS o WHERE COALESCE(o.sales, 0) > COALESCE(s.sales, 0)) + 1,
  CASE WHEN (SELECT SUM(sales) FROM sel) <> 0 THEN s.sales / (SELECT SUM(sales) FROM sel) END
FROM sel AS s
ORDER BY s.Product COLLATE en_us
