-- By the item's ordinal, Bikes in 2024: one item per ordinal, its name; naming PY in CALCULATE keeps
-- the row's ordinal filter, so the table holds PY on the PY row only, yet the item applied to the
-- measure is PY on every row: Bikes' 2023 sales.
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
py AS (SELECT sum(x.Quantity * x."Net Price") AS v
       FROM Sales x JOIN "Date" d ON d.Date = x."Order Date" JOIN Product p ON p.ProductKey = x.ProductKey
       JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
       WHERE c.Category = 'Bikes' AND d.Year = 2023)
SELECT ord, 1, name, (SELECT nullif(count(*), 0) FROM ti t2 WHERE t2.name = 'PY' AND t2.ord = ti.ord), py.v, py.v
FROM ti, py
ORDER BY ord
