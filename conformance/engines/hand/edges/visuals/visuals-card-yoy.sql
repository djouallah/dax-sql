-- Sales YoY % = (cur - py) / py, py = Sales Amount over the same dates a year back
-- (cur under Year = 2024 against 2023; with no year, every sale against the dates of 2023,
-- the Date table's dates shifted back a year); blank (no row) when py is blank or 0
SELECT (coalesce(cur, 0) - py) / py
FROM (
  SELECT
    SUM(s.Quantity * s."Unit Price") FILTER (WHERE d.Year = 2024) AS cur,
    SUM(s.Quantity * s."Unit Price") FILTER (WHERE d.Year = 2023) AS py
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
)
WHERE py IS NOT NULL AND py <> 0;
SELECT (coalesce(cur, 0) - py) / py
FROM (
  SELECT
    (SELECT SUM(Quantity * "Unit Price") FROM Sales) AS cur,
    SUM(s.Quantity * s."Unit Price") FILTER (WHERE d.Year = 2023) AS py
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
)
WHERE py IS NOT NULL AND py <> 0
