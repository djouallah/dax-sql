-- Per month: the larger of the month's returns and its sales by ship date; the lowest month.
WITH m AS (SELECT DISTINCT Month FROM "Date"),
r AS (
  SELECT m.Month,
         greatest(abs((SELECT sum(x.ReturnQty) FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d.Month = m.Month)),
                  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate WHERE d.Month = m.Month)) AS m0
  FROM m)
SELECT Month, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 1
