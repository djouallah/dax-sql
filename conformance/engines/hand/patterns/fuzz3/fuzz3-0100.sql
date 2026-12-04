-- Every product (and Product's blank row): its sales on its last date with sales, plus the whole
-- stock on hand (SUM(Inventory[On Hand]) in a row context only: every row).
WITH p AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
     daily AS (SELECT ProductKey, "Order Date" AS d, sum(Quantity * "Net Price") AS amt FROM Sales GROUP BY ALL),
     lastday AS (SELECT ProductKey, arg_max(amt, d) AS amt FROM daily GROUP BY 1),
     inv AS (SELECT sum("On Hand") AS oh FROM Inventory)
SELECT p.Product, CASE WHEN l.amt IS NULL AND inv.oh IS NULL THEN NULL ELSE coalesce(l.amt, 0) + coalesce(inv.oh, 0) END
FROM p CROSS JOIN inv LEFT JOIN lastday l ON l.ProductKey = p.ProductKey
