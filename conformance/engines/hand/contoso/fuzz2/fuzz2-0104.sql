-- Every month (the blank row's included): average quantity of all sales (a bare aggregate: no context transition) over quantity over the count of products
-- sold; the line value year to date at the month's last date (across years: the last year's).
WITH m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
sf AS (SELECT s.*, d.Month, p.Price FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey),
v AS (
  SELECT m.Month,
         (SELECT avg(Qty) FROM Sales) AS avgq,
         (SELECT sum(Qty) FROM sf WHERE sf.Month = m.Month) AS q,
         (SELECT count(*) FROM Product p WHERE (SELECT sum(Amount) FROM sf WHERE sf.Month = m.Month AND sf.ProductKey = p.ProductKey) > 0) AS ps,
         (SELECT max("Date") FROM "Date" d WHERE d.Month = m.Month) AS last
  FROM m)
SELECT Month,
       (avgq / nullif(q, 0)) / nullif(ps, 0),
       (SELECT sum(Qty * Price) FROM sf WHERE sf.OrderDate BETWEEN date_trunc('year', v.last) AND v.last)
FROM v
