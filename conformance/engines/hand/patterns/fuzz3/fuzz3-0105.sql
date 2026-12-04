-- The quarter x subcategory pairs of the sales. SUMMARIZE evaluates m0 under the group's sales
-- rows (their expanded rows: each sale's date and product together), with the currency Euro too
-- (KEEPFILTERS; the currency reaches Sales only).
-- Inventory and Budget see the group through the dates and products of its sales: inventory rows
-- whose date and product are those of one of the group's sales; budget rows of the group's
-- category in one of its sales' months.
WITH g AS (SELECT d.Quarter, sc.Subcategory, sc.CategoryKey, d.YearMonth, s.*
           FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
           JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)),
     k AS (SELECT DISTINCT Quarter, Subcategory, CategoryKey FROM g),
     r AS (SELECT k.Quarter, k.Subcategory,
       (SELECT count(*) FROM Inventory i WHERE EXISTS (SELECT 1 FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory
                                                         AND g."Order Date" = i."Date" AND g.ProductKey = i.ProductKey)) AS inv,
       (SELECT max(Budget) FROM Budget b WHERE b.CategoryKey = k.CategoryKey
          AND b.YearMonth IN (SELECT YearMonth FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory)) AS bud,
       -- CLOSINGBALANCEMONTH: the stock of the group's products at the end of the month of its last date
       (SELECT sum(i."On Hand") FROM Inventory i
          WHERE i.ProductKey IN (SELECT ProductKey FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory)
            AND i."Date" = (SELECT last_day(max("Order Date")) FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory)) AS closing,
       -- the average over the group's months of the stock of its products at the month's last date of the group
       (SELECT avg(oh) FROM (
          SELECT (SELECT sum(i."On Hand") FROM Inventory i
                  WHERE i.ProductKey IN (SELECT ProductKey FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory)
                    AND i."Date" = m.d) AS oh
          FROM (SELECT YearMonth, max("Order Date") AS d FROM g WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory GROUP BY 1) m)) AS avgme,
       (SELECT nullif(count(DISTINCT g.ProductKey), 0) FROM g JOIN Currency cu USING (CurrencyCode)
          WHERE g.Quarter = k.Quarter AND g.Subcategory = k.Subcategory AND cu.Currency = 'Euro') AS prods
     FROM k)
SELECT Quarter, Subcategory,
  CASE WHEN inv > 10 THEN closing WHEN coalesce(bud, 0) < 100 THEN avgme ELSE prods END
FROM r
