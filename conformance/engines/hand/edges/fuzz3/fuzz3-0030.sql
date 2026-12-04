-- role Retail: Customer[Segment] = "Retail"; filters: Customer[City] = "Brisbane" and <> "Kyoto"
WITH c AS (
  SELECT CustomerKey FROM Customer
  WHERE Segment = 'Retail' AND City = 'Brisbane' AND City IS DISTINCT FROM 'Kyoto'
), s AS (
  SELECT s.*, d.Weekend FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE s.CustomerKey IN (SELECT CustomerKey FROM c)
), w AS (
  SELECT Weekend, MAX("Date") AS last_date FROM "Date" GROUP BY Weekend
), base AS (
  SELECT w.Weekend,
    (SELECT AVG(s.Discount) FROM s WHERE s."Order Date" BETWEEN make_date(year(w.last_date), 1, 1) AND w.last_date) AS ytd_disc,
    (SELECT COUNT(DISTINCT s.CustomerKey) FROM s WHERE s.Weekend = w.Weekend) AS n_cust,
    (SELECT COUNT(*) FROM s WHERE s.Weekend = w.Weekend) AS n_sales,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM s WHERE s.Weekend = w.Weekend) AS amt,
    (SELECT SUM(s.Quantity * s."Unit Cost") FROM s WHERE s.Weekend = w.Weekend) AS cost,
    (SELECT MAX(t.Target) FROM Target t JOIN "Date" d ON d."Date" = t."Date" WHERE d.Weekend = w.Weekend) AS max_target,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM s
       WHERE s."Order Date" IN (SELECT CAST(d."Date" - INTERVAL 1 YEAR AS DATE) FROM "Date" d WHERE d.Weekend = w.Weekend)) AS py
  FROM w
), m AS (
  SELECT Weekend,
    CASE
      WHEN COALESCE(ytd_disc, 0) > 100 THEN CASE WHEN COALESCE(amt, 0) <> 0 THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / amt END
      WHEN n_cust + n_sales < 100 THEN max_target
      ELSE CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE COALESCE(amt, 0) - COALESCE(cost, 0) END
    END AS m0,
    CASE WHEN py IS NOT NULL AND py <> 0 THEN (COALESCE(amt, 0) - py) / py END AS m1
  FROM base
)
SELECT Weekend, m0, m1 FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL
