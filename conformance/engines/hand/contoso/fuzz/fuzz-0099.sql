-- Per name (with the blank row): no context transition, so all sales once per price (with the blank
-- row) less the smallest return.
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL)
SELECT n.Name,
       ((SELECT count(DISTINCT Price) FROM Product) + 1) * (SELECT sum(Amount) FROM Sales)
         - coalesce((SELECT min(ReturnQty) FROM Returns), 0) AS m0
FROM n
