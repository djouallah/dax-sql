-- Per year (with the Date blank row): the previous year's sales; for Blue, three times its return
-- rate (returns over quantity), 0 when blank.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     r AS (
  SELECT y."Year",
    (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Year" = y."Year" - 1) AS m0,
    (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN "Date" d ON d."Date" = r."Date"
      WHERE p.Color = 'Blue' AND d."Year" = y."Year") AS rq,
    (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
      WHERE p.Color = 'Blue' AND d."Year" = y."Year") AS q
  FROM years y)
SELECT "Year", m0, coalesce(3 * CASE WHEN q <> 0 THEN rq / q END, 0) FROM r
