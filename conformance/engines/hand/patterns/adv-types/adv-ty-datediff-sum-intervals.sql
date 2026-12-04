-- DATEDIFF counts the boundaries crossed: days, weeks starting Sunday, months, quarters, years;
-- hours are the days times 24.
WITH s AS (SELECT "Order Date" AS a, "Delivery Date" AS b FROM Sales)
SELECT sum(b - a),
       sum(((b - dayofweek(b)::INT) - (a - dayofweek(a)::INT)) // 7),
       sum((year(b) * 12 + month(b)) - (year(a) * 12 + month(a))),
       sum((year(b) * 4 + quarter(b)) - (year(a) * 4 + quarter(a))),
       sum(year(b) - year(a)),
       sum((b - a) * 24)
FROM s
