-- m0: the class is not in scope: the state's cities (MINX over the categories of a value no
-- category row changes). m2: the category filter keeps every category when the state has store
-- sales (COUNTROWS sees no category row); the catalog MIN is not filtered by the store.
-- store has no blank row: a store sale with no store is the ghost member, its group shown since its
-- store aggregates have rows. There DISTINCTCOUNT of the city is blank, and the archive rows, read before
-- any store aggregate, are blank; the catalog MIN of m2 comes after the FILTER's COUNTROWS: it keeps its value.
WITH last_year AS (SELECT MAX(d_year) AS y FROM date_dim),
s AS (
  SELECT st.s_state AS state, st.s_store_sk IS NULL AS ghost,
    SUM(ss.ss_ext_sales_price) FILTER (WHERE d.d_year < (SELECT y FROM last_year)) AS ly,
    SUM(ss.ss_net_profit) AS profit,
    SUM(ss.ss_ext_sales_price) FILTER (WHERE d.d_year = (SELECT y FROM last_year)) AS ytd,
    MIN(ss.ss_quantity) AS min_qty
  FROM store_sales ss
  LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  GROUP BY 1, 2
), cities AS (
  SELECT s_state AS state, NULLIF(COUNT(DISTINCT s_city), 0) AS n FROM store GROUP BY 1
), a AS (SELECT SUM(row_count) AS src FROM stg_tpcds_archive_log),
c AS (SELECT MIN(cs_net_profit) AS mn FROM catalog_sales),
g AS (SELECT DISTINCT s_state AS state, false AS ghost FROM store
  UNION ALL SELECT NULL, true WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_store_sk IS NULL OR ss_store_sk NOT IN (SELECT s_store_sk FROM store))),
r AS (
  SELECT g.state, CASE WHEN NOT g.ghost THEN ci.n END AS m0,
    CASE WHEN g.ghost THEN NULL ELSE a.src END AS src,
    s.ly, s.profit, s.ytd, s.min_qty, c.mn
  FROM g
  LEFT JOIN s ON s.state IS NOT DISTINCT FROM g.state AND s.ghost = g.ghost
  LEFT JOIN cities ci ON ci.state IS NOT DISTINCT FROM g.state
  CROSS JOIN a CROSS JOIN c
), o AS (
  SELECT state, m0,
    CASE WHEN src IS NULL AND ly IS NULL AND profit IS NULL THEN NULL
         ELSE COALESCE(src * 2, 0) + COALESCE(ly * 2, 0) + COALESCE(profit, 0) END / NULLIF(ABS(ytd), 0) AS m1,
    ROUND(mn / NULLIF(min_qty, 0), 4) AS m2
  FROM r
)
SELECT * FROM o WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
