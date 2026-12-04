-- AVERAGE of a fixed decimal column is a fixed decimal: 4 places, half away from zero
SELECT c.month, (sign(sum(f.price)) * ((CAST(2 * abs(sum(f.price)) * 10000 AS HUGEINT) + count(f.price)) // (2 * count(f.price))) / 10000.0) AS v FROM fct_summary f JOIN dim_calendar c ON f.date = c.date WHERE c.month IS NOT NULL GROUP BY c.month
