-- By month of 2024: sales from the quarter's start to the month's end, and the same span a quarter
-- back (the month three back runs to its end).
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS e FROM "Date" WHERE Year = 2024 GROUP BY ALL),
b AS (SELECT ym, e, date_trunc('quarter', e)::DATE AS q0, (date_trunc('quarter', e) - INTERVAL 3 MONTH)::DATE AS p0,
             last_day((e - INTERVAL 3 MONTH)::DATE) AS pe FROM m),
amt AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS v FROM Sales s JOIN "Date" dd ON dd."Date" = s."Order Date"),
r AS (SELECT ym, (SELECT sum(v) FROM amt WHERE d BETWEEN q0 AND e) AS qtd,
                 (SELECT sum(v) FROM amt WHERE d BETWEEN p0 AND pe) AS pqtd FROM b)
SELECT * FROM r WHERE qtd IS NOT NULL OR pqtd IS NOT NULL ORDER BY ym
