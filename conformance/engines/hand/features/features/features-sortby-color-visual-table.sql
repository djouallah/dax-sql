WITH r AS (SELECT p."Color", p."Color Order", grouping(p."Color") = 1 AS gt, SUM(x."Amount") AS sales, SUM(x."Quantity") AS qty
           FROM "Product" p JOIN "Sales" x USING ("ProductKey")
           GROUP BY GROUPING SETS ((), (p."Color", p."Color Order")))
SELECT "Color", "Color Order", gt, sales, qty FROM r ORDER BY gt DESC, "Color Order" NULLS FIRST, "Color" NULLS FIRST
