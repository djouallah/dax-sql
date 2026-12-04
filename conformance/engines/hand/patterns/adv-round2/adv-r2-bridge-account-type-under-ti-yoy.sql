-- Account filters AccountCustomer, which filters Customer (both directions), which filters Sales.
-- By account type and year: sales of the customers holding an account of the type (each once), and
-- the sum over the accounts of their holders' sales; under Current, PY (the year before, none before
-- 2022) and YoY (cur - PY when both are there).
WITH cs AS (SELECT sa.CustomerKey, d.Year, sum(sa.Quantity * sa."Net Price") AS amt
            FROM Sales sa JOIN "Date" d ON d."Date" = sa."Order Date" GROUP BY ALL),
types AS (SELECT DISTINCT "Account Type" AS t FROM Account),
yrs AS (SELECT DISTINCT Year FROM "Date"),
v AS (SELECT t.t, y.Year,
   (SELECT sum(amt) FROM cs WHERE cs.Year = y.Year AND cs.CustomerKey IN
      (SELECT ac.CustomerKey FROM AccountCustomer ac JOIN Account a USING (AccountKey) WHERE a."Account Type" = t.t)) AS s,
   (SELECT sum(cs.amt) FROM Account a JOIN AccountCustomer ac USING (AccountKey) JOIN cs USING (CustomerKey)
      WHERE a."Account Type" = t.t AND cs.Year = y.Year) AS it
   FROM types t, yrs y),
w AS (SELECT c.t, c.Year, c.s, c.it, p.s AS ps, p.it AS pit FROM v c LEFT JOIN v p ON p.t = c.t AND p.Year = c.Year - 1),
r AS (SELECT t, Year, 'Current' AS item, 0 AS ord, s, it FROM w
      UNION ALL SELECT t, Year, 'PY', 1, ps, pit FROM w
      UNION ALL SELECT t, Year, 'YoY', 2, s - ps, it - pit FROM w)
SELECT * FROM r WHERE s IS NOT NULL OR it IS NOT NULL ORDER BY t, Year, ord
