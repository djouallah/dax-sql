-- stores "pri" and "ese", promotions other than "ese" (a promotion with no name kept, and the blank promotion
-- of a sale with no or an unknown one: blank <> "ese"), per year:
-- m0: the year's months when archive source rows x 2 + the year's top catalog profit > 1 (one test for every month)
-- m1: the year's store revenue YoY / its store revenue, or 0
-- m2: store quantity
WITH ss AS (
  SELECT d.d_year, d.d_date_sk_1 IS NULL AS ghost, SUM(ss.ss_ext_sales_price) AS rev, SUM(ss.ss_quantity) AS qty
  FROM store_sales ss
  JOIN store s ON s.s_store_sk = ss.ss_store_sk AND s.s_store_name IN ('pri', 'ese')
  LEFT JOIN promotion p ON p.p_promo_sk = ss.ss_promo_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  WHERE p.p_promo_name IS DISTINCT FROM 'ese'
  GROUP BY ALL
), cs AS (
  SELECT d.d_year, MAX(cs.cs_net_profit) AS top
  FROM catalog_sales cs
  LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  WHERE p.p_promo_name IS DISTINCT FROM 'ese'
  GROUP BY ALL
), y AS (
  -- the calendar's years, and the ghost year (store sales whose date key finds no row) when its store
  -- aggregates have rows; there the FILTER over the months (its body an IF) and the COALESCE are blank
  SELECT d_year, COUNT(DISTINCT d_moy) AS months, false AS ghost FROM date_dim GROUP BY ALL
  UNION ALL SELECT NULL, NULL, true WHERE EXISTS (SELECT 1 FROM ss WHERE ghost)
)
SELECT y.d_year,
  CASE WHEN COALESCE((SELECT SUM(row_count) FROM stg_tpcds_archive_log) * 2, 0) + COALESCE(cs.top, 0) > 1 THEN y.months END AS m0,
  CASE WHEN NOT y.ghost THEN COALESCE(((COALESCE(c.rev, 0) - l.rev) / NULLIF(l.rev, 0)) / NULLIF(c.rev, 0), 0) END AS m1,
  c.qty AS m2
FROM y
LEFT JOIN ss c ON c.ghost = y.ghost AND c.d_year IS NOT DISTINCT FROM y.d_year
LEFT JOIN ss l ON l.d_year = y.d_year - 1
LEFT JOIN cs ON NOT y.ghost AND cs.d_year = y.d_year
