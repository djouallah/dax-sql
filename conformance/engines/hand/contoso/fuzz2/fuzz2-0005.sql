-- Per month (blank row included): the row context is no filter, so SUM(Amount) is the total, the
-- inner CALCULATE's months with more than 10 big orders are none (blank), COUNTROWS(Sales) is the
-- total and the RANKX of the total average return ranks 1: 1 when the month's quantity times the
-- total amount is positive, else IF(HASONEVALUE(Quarter)) over all dates: blank.
WITH months AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
q AS (SELECT m."Month", (SELECT sum(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Month" = m."Month") AS qty FROM months m)
SELECT "Month",
  CASE WHEN coalesce(qty, 0) * (SELECT sum(Amount) FROM Sales) * 2 > 0
       THEN CASE WHEN (SELECT count(*) FROM Sales) > 1000 THEN NULL ELSE 1 END
       ELSE CASE WHEN (SELECT count(DISTINCT Quarter) FROM "Date") = 1 THEN (SELECT count(DISTINCT City) FROM Customer) END END
FROM q
