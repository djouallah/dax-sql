WITH m AS (SELECT DISTINCT Month FROM "Date"),
x AS (SELECT d.Month, sum(r.ReturnQty) AS x FROM Returns r JOIN "Date" d ON r.Date = d.Date GROUP BY d.Month),
y AS (SELECT d.Month, count(*) AS y FROM Sales s JOIN "Date" d ON s.ShipDate = d.Date GROUP BY d.Month)
SELECT m.Month, x.x, y.y FROM m LEFT JOIN x USING (Month) LEFT JOIN y USING (Month)
