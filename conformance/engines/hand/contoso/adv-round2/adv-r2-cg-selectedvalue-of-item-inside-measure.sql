-- 2024: the measure sees the item's name; Orders under the item (PY: 2023's, YTD: the year's).
WITH o AS (SELECT d.Year, count(*) AS n FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
items AS (SELECT * FROM (VALUES ('Current', 0, 2024), ('YTD', 1, 2024), ('PY', 2, 2023)) t(item, ord, yr))
SELECT i.item, i.ord, i.item || ':' || coalesce(CAST(o.n AS VARCHAR), '') FROM items i LEFT JOIN o ON o.Year = i.yr ORDER BY i.ord
