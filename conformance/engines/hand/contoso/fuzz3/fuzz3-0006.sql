-- Quarter and product name of each sale. m0: the quantity at the first month of ALL(Month) by
-- ascending order (the blank row's month sorts first). m1: SUMMARIZE's group filters the sales
-- rows themselves; the year to date of the group's last order date keeps them, the average quantity there.
WITH f AS (SELECT s.*, d.Quarter, p.Name FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey),
g AS (SELECT Quarter, Name, max(OrderDate) AS last FROM f GROUP BY Quarter, Name),
first_month AS (SELECT NULL::BIGINT AS Month)
SELECT g.Quarter, g.Name,
       (SELECT sum(f.Qty) FROM f JOIN "Date" d ON d."Date" = f.OrderDate, first_month fm
         WHERE f.Quarter = g.Quarter AND f.Name = g.Name AND d.Month IS NOT DISTINCT FROM fm.Month),
       (SELECT avg(f.Qty) FROM f WHERE f.Quarter = g.Quarter AND f.Name = g.Name
          AND f.OrderDate BETWEEN date_trunc('year', g.last) AND g.last)
FROM g
