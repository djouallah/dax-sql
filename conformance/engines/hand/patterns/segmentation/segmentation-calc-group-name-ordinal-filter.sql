-- 2024, per Time Intelligence item (name, ordinal): the Top band's sales (customers banded by their
-- sales in the period) under the item; then with the name set to PY (the filter on the name clears the
-- row's ordinal, its sort-by column, so PY applies on every row), and with the ordinal removed too.
WITH ys AS (SELECT d.Year, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL),
top AS (SELECT ys.Year, sum(ys.s) AS v FROM ys JOIN Segments g ON g.Segment = 'Top'
        AND ys.s >= g."Min Sales" AND ys.s < g."Max Sales" GROUP BY ALL),
v AS (SELECT (SELECT v FROM top WHERE Year = 2024) AS cur, (SELECT v FROM top WHERE Year = 2023) AS py),
ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
yoy AS (SELECT CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END AS d FROM v)
SELECT ti.name, ti.ord,
       CASE ti.name WHEN 'PY' THEN v.py WHEN 'YoY' THEN yoy.d
                    WHEN 'YoY %' THEN yoy.d / nullif(v.py, 0) ELSE v.cur END,
       v.py,
       v.py
FROM ti, v, yoy ORDER BY ti.ord
