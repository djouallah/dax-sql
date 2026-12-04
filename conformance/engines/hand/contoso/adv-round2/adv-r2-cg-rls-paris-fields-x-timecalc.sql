-- Role Paris, 2024: field parameter rows (Sales, Quantity; Color has no measure) x items Current,
-- YTD (the year), PY (2023), YOY (2024 - 2023).
WITH ps AS (SELECT s.Amount, s.Qty, d.Year FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            JOIN "Date" d ON d.Date = s.OrderDate),
fields AS (SELECT * FROM (VALUES ('Sales', 0), ('Quantity', 1), ('Color', 2)) t(f, o)),
items AS (SELECT * FROM (VALUES ('Current', 0), ('YTD', 1), ('PY', 2), ('YOY', 3)) t(item, ord)),
y AS (SELECT f.f, f.o,
        CASE f.o WHEN 0 THEN (SELECT sum(Amount) FROM ps WHERE Year = 2024) WHEN 1 THEN (SELECT sum(Qty) FROM ps WHERE Year = 2024) END AS cur,
        CASE f.o WHEN 0 THEN (SELECT sum(Amount) FROM ps WHERE Year = 2023) WHEN 1 THEN (SELECT sum(Qty) FROM ps WHERE Year = 2023) END AS prev
      FROM fields f),
r AS (SELECT y.f, y.o, i.item, i.ord,
        CASE i.item WHEN 'Current' THEN cur WHEN 'YTD' THEN cur WHEN 'PY' THEN prev
          ELSE CASE WHEN cur IS NULL AND prev IS NULL THEN NULL ELSE coalesce(cur, 0) - coalesce(prev, 0) END END AS v
      FROM y, items i)
SELECT f, o, item, ord, v FROM r WHERE v IS NOT NULL ORDER BY o, ord
