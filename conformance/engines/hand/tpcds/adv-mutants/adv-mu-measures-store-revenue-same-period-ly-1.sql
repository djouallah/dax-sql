-- 2025's months x the states (the blank one too: sales whose store key finds no store row, the ghost member, shown
-- where it has revenue); YTD: January 1 to the month's end; YoY against the same month of 2024
WITH m AS (
  SELECT d.d_year AS y, d.d_moy AS moy, s.s_state AS st, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), g AS (SELECT DISTINCT d_year, d_moy, st.s_state FROM date_dim, (SELECT s_state FROM store UNION SELECT NULL) st WHERE d_year = 2025),
r AS (
  SELECT g.d_year, g.d_moy, g.s_state,
    (SELECT SUM(rev) FROM m WHERE m.y = g.d_year AND m.moy <= g.d_moy AND m.st IS NOT DISTINCT FROM g.s_state) AS ytd,
    (SELECT rev FROM m WHERE m.y = g.d_year AND m.moy = g.d_moy AND m.st IS NOT DISTINCT FROM g.s_state) AS cur,
    (SELECT rev FROM m WHERE m.y = g.d_year - 1 AND m.moy = g.d_moy AND m.st IS NOT DISTINCT FROM g.s_state) AS ly
  FROM g
)
SELECT d_year, d_moy, s_state, ytd, (COALESCE(cur, 0) - ly) / ly AS yoy
FROM r WHERE ytd IS NOT NULL OR ly IS NOT NULL
ORDER BY d_year, d_moy, s_state NULLS FIRST
