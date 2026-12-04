-- Numbers as text in CONCATENATEX: a decimal number (Price / 3) to 15 significant digits; a fixed
-- decimal divided by a number (Amount / 7) is a fixed decimal, rounded to 4 places, zeros dropped.
WITH a AS (SELECT "ProductKey" AS o, "Price"::DOUBLE / 3 AS x FROM Product),
fa AS (SELECT o, CASE WHEN x = 0 THEN '0'
                      WHEN greatest(0, 14 - floor(log10(abs(x))))::INTEGER = 0 THEN printf('%.0f', x)
                      ELSE rtrim(rtrim(printf('%.*f', greatest(0, 14 - floor(log10(abs(x))))::INTEGER, x), '0'), '.') END AS v FROM a),
b AS (SELECT "OrderDate" AS o, round("Amount"::DECIMAL(38, 10) / 7, 4) AS x FROM Sales),
fb AS (SELECT o, CASE WHEN x::VARCHAR LIKE '%.%' THEN rtrim(rtrim(x::VARCHAR, '0'), '.') ELSE x::VARCHAR END AS v FROM b)
SELECT (SELECT string_agg(v, ';' ORDER BY o) FROM fa), (SELECT string_agg(v, '|' ORDER BY o) FROM fb)
