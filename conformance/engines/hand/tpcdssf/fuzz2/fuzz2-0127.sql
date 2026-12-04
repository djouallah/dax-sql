-- items priced other than 37.82 (a blank price kept); per year (a year a year back is the year before, whole).
-- m0: the year's store profit share, all items over all items (ALLEXCEPT(item, i_brand) drops the price filter): 1.
-- m1: 0 when catalog quantity the year before over the items' store profit share is blank, else the average catalog
-- quantity. m2: catalog rows. A sale with no (or an unknown) date is the date's Direct Lake ghost member: a blank year,
-- a group where its catalog rows are (no year to date: m0 blank; m1, an IF on sales, blank)
WITH f AS (
  SELECT * FROM item WHERE i_current_price IS DISTINCT FROM 37.82
), s AS (
  SELECT d.d_year, SUM(ss.ss_net_profit) AS np, SUM(ss.ss_net_profit) FILTER (WHERE ss.ss_item_sk IN (SELECT i_item_sk FROM f)) AS npf
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  GROUP BY ALL
), c AS (
  SELECT d.d_year, SUM(cs.cs_quantity) AS q, AVG(cs.cs_quantity) AS aq, COUNT(*) AS n
  FROM catalog_sales cs LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  WHERE cs.cs_item_sk IN (SELECT i_item_sk FROM f)
  GROUP BY ALL
), t AS (
  SELECT y.d_year, y.ghost, s.np / NULLIF(s.np, 0) AS m0, l.q / NULLIF(s.npf / NULLIF(s.np, 0), 0) AS r, c.aq, c.n
  FROM (SELECT DISTINCT d_year, FALSE AS ghost FROM date_dim UNION ALL SELECT NULL, TRUE) y
  LEFT JOIN s ON s.d_year = y.d_year
  LEFT JOIN c ON c.d_year IS NOT DISTINCT FROM y.d_year
  LEFT JOIN c l ON l.d_year = y.d_year - 1
)
SELECT d_year, m0,
  CASE WHEN ghost THEN NULL WHEN r IS NULL OR NOT EXISTS (SELECT 1 FROM f) THEN 0 ELSE aq END AS m1, n AS m2
FROM t
WHERE NOT ghost OR m0 IS NOT NULL OR m2 IS NOT NULL
