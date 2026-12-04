-- SUMMARIZECOLUMNS(Customer[City], Date[Month], m0): every (city, month) pair with Sales rows
-- (a pair with none gives a blank m0, dropped). The blank city: customers with none and Sales'
-- unmatched customer keys (Customer's blank row); '' its own city.
-- m0 = SWITCH(TRUE(), [Margin] > 100, MIN(Quantity), [Total Weight] < 0, [Total Quantity],
--   [Unshipped Lines] (blank when 0)).
WITH s AS (
  SELECT c."City" AS city, d."Month" AS mo, f."Quantity" AS qty,
         f."Quantity" * f."Unit Price" AS amt, f."Quantity" * f."Unit Cost" AS cost,
         f."Quantity" * p."Weight" AS w, f."Ship Date" AS ship
  FROM Sales f
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
  JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
),
g AS (
  SELECT city, mo, sum(amt) - sum(cost) AS margin, min(qty) AS minq, sum(w) AS w, sum(qty) AS q,
         nullif(count(*) FILTER (WHERE ship IS NULL), 0) AS unshipped
  FROM s GROUP BY ALL
),
r AS (
  SELECT city, mo,
    CASE WHEN margin > 100 THEN minq WHEN w < 0 THEN q ELSE unshipped END AS m0
  FROM g
)
SELECT city, mo, m0 FROM r WHERE m0 IS NOT NULL
