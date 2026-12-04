-- Customer and city outside Rome (with the blank row): in the years with returns, the quarters where
-- the product count (Date does not reach Product) is over 1, when the customer has sales there.
WITH g AS (SELECT DISTINCT Customer, City FROM Customer WHERE City <> 'Rome' UNION ALL SELECT NULL, NULL),
yrs AS (SELECT d."Year" FROM Returns x JOIN "Date" d ON d."Date" = x."Date" GROUP BY d."Year" HAVING abs(sum(x.ReturnQty)) > 0),
pc AS (SELECT nullif(count(*), 0) AS v FROM Product),
r AS (SELECT g.Customer, g.City,
        (SELECT nullif(count(*), 0) FROM (SELECT DISTINCT Quarter FROM "Date" WHERE "Year" IN (SELECT "Year" FROM yrs)) q, pc
          WHERE CASE WHEN (SELECT sum(s.Qty) FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
                            JOIN "Date" d ON d."Date" = s.OrderDate
                            WHERE cu.Customer = g.Customer AND cu.City = g.City AND d."Year" IN (SELECT "Year" FROM yrs)) IS NULL
                     THEN 0 ELSE coalesce(pc.v, 0) END > 1) AS m0
      FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL
