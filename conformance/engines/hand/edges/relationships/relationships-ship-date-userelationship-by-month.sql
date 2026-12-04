-- per Year Month (Date's blank row included): lines and amounts by Order Date and by Ship Date
-- (USERELATIONSHIP; NULL ship dates and those past the table on the blank row); unshipped lines
-- (NULL ship date) by order month
WITH ym AS (SELECT DISTINCT "Year Month" AS ym FROM "Date" UNION SELECT NULL),
s AS (
  SELECT s."Ship Date", s.Quantity * s."Unit Price" AS amt, od."Year Month" AS oym, sd."Year Month" AS sym
  FROM Sales s
  LEFT JOIN "Date" od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"
),
m AS (
  SELECT ym.ym,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE oym IS NOT DISTINCT FROM ym.ym) AS ol,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE sym IS NOT DISTINCT FROM ym.ym) AS sl,
    (SELECT SUM(amt) FROM s WHERE oym IS NOT DISTINCT FROM ym.ym) AS oa,
    (SELECT SUM(amt) FROM s WHERE sym IS NOT DISTINCT FROM ym.ym) AS sa,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE oym IS NOT DISTINCT FROM ym.ym AND "Ship Date" IS NULL) AS ul
  FROM ym
)
SELECT * FROM m WHERE COALESCE(ol, sl, oa, sa, ul) IS NOT NULL ORDER BY ym NULLS FIRST
