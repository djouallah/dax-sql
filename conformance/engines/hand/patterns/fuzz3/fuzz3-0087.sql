-- Every brand (and Product's blank row). ADDCOLUMNS gives a row context only: the measures see the
-- brand (context transition), MIN(Sales[Quantity]), SUM(Budget[Budget]) and COUNTROWS(Product) do
-- not (the whole tables).
-- m0: when the brand's stock at the Date table's last date passes 0 and some sale has a quantity,
-- [Context Level] ('Total' when the brand has sales: no subcategory or category in scope), else the
-- whole budget.
-- m1: the larger of the brand's sales to customers holding no account and the count of products.
WITH b AS (SELECT Brand FROM Product UNION SELECT NULL),
     inv AS (SELECT p.Brand, sum(i."On Hand") AS oh FROM Inventory i JOIN Product p USING (ProductKey)
             WHERE i."Date" = (SELECT max("Date") FROM "Date") GROUP BY 1),
     amt AS (SELECT p.Brand, sum(s.Quantity * s."Net Price") AS a,
                    sum(s.Quantity * s."Net Price") FILTER (WHERE s.CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer)) AS nb
             FROM Sales s JOIN Product p USING (ProductKey) GROUP BY 1),
     g AS (SELECT (SELECT min(Quantity) FROM Sales) AS mq, (SELECT sum(Budget) FROM Budget) AS bud,
                  (SELECT count(*) FROM Product) AS np)
SELECT b.Brand,
  CASE WHEN coalesce(inv.oh, 0) > 0 AND g.mq IS NOT NULL
       THEN (CASE WHEN amt.a IS NOT NULL THEN 'Total' END)::VARIANT
       ELSE g.bud::DOUBLE::VARIANT END,
  CASE WHEN amt.nb IS NULL AND g.np = 0 THEN NULL ELSE greatest(coalesce(amt.nb, 0), g.np) END
FROM b CROSS JOIN g
LEFT JOIN inv ON inv.Brand IS NOT DISTINCT FROM b.Brand
LEFT JOIN amt ON amt.Brand IS NOT DISTINCT FROM b.Brand
