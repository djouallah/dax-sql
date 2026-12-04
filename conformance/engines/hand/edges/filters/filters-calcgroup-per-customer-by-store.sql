-- The Per Customer item, by Store[StoreKey] (with Store's blank row: the sales of keys no store has):
-- Sales, Margin and Quantity divided by the distinct non-blank customers; Margin %, Lines, Customers
-- (a blank customer key counted) and Customers No Blank as they are
WITH k AS (SELECT StoreKey FROM Store UNION ALL SELECT NULL),
f AS (
  SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS k, 1 AS one, s.CustomerKey,
    s.Quantity, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales AS s
),
a AS (
  SELECT k.StoreKey, SUM(f.amt) AS amt, SUM(f.cost) AS cost, SUM(f.Quantity) AS qty,
    NULLIF(COUNT(f.one), 0) AS lines,
    NULLIF(COUNT(DISTINCT f.CustomerKey) + COALESCE(MAX(CASE WHEN f.CustomerKey IS NULL AND f.one IS NOT NULL THEN 1 END), 0), 0) AS cust,
    NULLIF(COUNT(DISTINCT f.CustomerKey), 0) AS cnb
  FROM k LEFT JOIN f ON f.k IS NOT DISTINCT FROM k.StoreKey
  GROUP BY k.StoreKey
),
m AS (
  SELECT StoreKey,
    CASE WHEN cnb IS NOT NULL THEN amt / cnb END AS sales,
    CASE WHEN cnb IS NOT NULL AND (amt IS NOT NULL OR cost IS NOT NULL) THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / cnb END AS margin,
    CASE WHEN cnb IS NOT NULL THEN qty / cnb END AS qty,
    CASE WHEN COALESCE(amt, 0) <> 0 THEN (amt - COALESCE(cost, 0)) / amt END AS mpct,
    lines, cust, cnb
  FROM a
)
SELECT * FROM m
WHERE sales IS NOT NULL OR margin IS NOT NULL OR qty IS NOT NULL OR mpct IS NOT NULL
   OR lines IS NOT NULL OR cust IS NOT NULL OR cnb IS NOT NULL
ORDER BY StoreKey NULLS FIRST
