-- ADDCOLUMNS(CROSSJOIN(VALUES(Year), VALUES(Month)), ABS(COUNTROWS(GENERATE(VALUES(Format),
-- TOPN(1, VALUES(Brand), CALCULATE([Big Customers], PARALLELPERIOD(Date, -1, QUARTER))))))).
-- CALCULATE turns every row (year, month, format, brand) into filters; PARALLELPERIOD: the whole
-- quarter before the month (none for a blank year or month, or before the calendar). Big Customers:
-- the customers (Sales reaches Customer) with sales > 1000 there. TOPN(1) keeps every brand tied
-- at the top (all of them when all are blank); m0 counts them over the formats.
WITH s AS (
  SELECT x.*, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost, x.Quantity * p.Weight AS wt,
    c.CustomerKey AS ck, p.Product, p.Brand, p.Color, c.Segment, c.City, st.Store, sp.Format, co.Country, r.Region,
    d."Date" AS dk, d.Year, d.Quarter, d.Month, d.Weekend
  FROM Sales x
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
ym AS (SELECT y.Year, m.Month FROM (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL) y, (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL) m),
rng AS (
  SELECT Year, Month, CASE WHEN Year IS NOT NULL AND Month IS NOT NULL AND EXISTS (SELECT 1 FROM "Date" d WHERE d.Year = ym.Year AND d.Month = ym.Month)
    THEN (date_trunc('quarter', make_date(Year, Month, 1)) - INTERVAL 3 MONTH)::DATE END AS q0
  FROM ym
),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
cust AS (
  SELECT rng.Year, rng.Month, s.Format, s.Brand, s.ck, sum(s.amt) AS a
  FROM rng JOIN s ON s.dk >= rng.q0 AND s.dk < rng.q0 + INTERVAL 3 MONTH
  GROUP BY ALL
),
big AS (SELECT Year, Month, Format, Brand, count(*) FILTER (WHERE a > 1000) AS n FROM cust GROUP BY ALL),
v AS (
  SELECT ym.Year, ym.Month, f.Format, b.Brand, nullif(big.n, 0) AS v
  FROM ym CROSS JOIN f CROSS JOIN b
  LEFT JOIN big ON big.Year IS NOT DISTINCT FROM ym.Year AND big.Month IS NOT DISTINCT FROM ym.Month
    AND big.Format IS NOT DISTINCT FROM f.Format AND big.Brand IS NOT DISTINCT FROM b.Brand
),
w AS (SELECT *, max(v) OVER (PARTITION BY Year, Month, Format) AS mx FROM v)
SELECT Year, Month, abs(count(*) FILTER (WHERE v IS NOT DISTINCT FROM mx)) AS m0
FROM w GROUP BY Year, Month
