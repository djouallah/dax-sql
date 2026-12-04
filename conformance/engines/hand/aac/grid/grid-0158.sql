-- AVERAGE of a fixed decimal column is a fixed decimal: 4 places, half away from zero
-- a date with no calendar row goes to the calendar's blank row
SELECT c.month, (sign(sum(f.price)) * ((CAST(2 * abs(sum(f.price)) * 10000 AS HUGEINT) + count(f.price)) // (2 * count(f.price))) / 10000.0) AS v FROM fct_summary f LEFT JOIN dim_calendar c ON f.date = c.date GROUP BY c.month
