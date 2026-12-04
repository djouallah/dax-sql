-- 2026: quarter x day of week matrix with totals both ways; the column header, then the body with column indexes
WITH f AS (
  SELECT d.d_qoy, d.d_dow, ss.ss_ext_sales_price AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk WHERE d.d_year = 2026
), core AS (
  SELECT * FROM (
    SELECT CASE WHEN GROUPING(d_qoy) = 0 THEN d_qoy END AS d_qoy, CASE WHEN GROUPING(d_dow) = 0 THEN d_dow END AS d_dow,
           GROUPING(d_qoy) = 1 AS rt, GROUPING(d_dow) = 1 AS ct, SUM(rev) AS rev
    FROM f GROUP BY CUBE (d_qoy, d_dow)
  ) WHERE rev IS NOT NULL
)
SELECT DISTINCT d_dow, ct FROM core ORDER BY ct, d_dow;
WITH f AS (
  SELECT d.d_qoy, d.d_dow, ss.ss_ext_sales_price AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk WHERE d.d_year = 2026
), core AS (
  SELECT * FROM (
    SELECT CASE WHEN GROUPING(d_qoy) = 0 THEN d_qoy END AS d_qoy, CASE WHEN GROUPING(d_dow) = 0 THEN d_dow END AS d_dow,
           GROUPING(d_qoy) = 1 AS rt, GROUPING(d_dow) = 1 AS ct, SUM(rev) AS rev
    FROM f GROUP BY CUBE (d_qoy, d_dow)
  ) WHERE rev IS NOT NULL
), sec AS (
  SELECT d_dow, ct, row_number() OVER (ORDER BY ct, d_dow) - 1 AS idx FROM (SELECT DISTINCT d_dow, ct FROM core)
), pri AS (SELECT DISTINCT d_qoy, rt FROM core)
SELECT p.d_qoy, p.rt, c.rev, s.idx
FROM pri p
LEFT JOIN core c ON c.d_qoy IS NOT DISTINCT FROM p.d_qoy AND c.rt = p.rt
LEFT JOIN sec s ON s.d_dow IS NOT DISTINCT FROM c.d_dow AND s.ct = c.ct
ORDER BY p.rt DESC, p.d_qoy, s.idx
