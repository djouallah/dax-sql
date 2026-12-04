-- items other than Books: their colors by every month, the archive's source rows over the least store
-- sale. item's blank row (promotion's relationship to it does not rely on referential integrity) has
-- no sales. A sale whose date finds no row is date_dim's ghost member: its group's m0 reads the archive
-- (a table that does not reach date_dim) before any store-sales aggregate, so it is blank and the
-- group is dropped.
WITH s AS (
  SELECT i.i_color, d.d_moy, MIN(ss.ss_ext_sales_price) AS mn
  FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk
  JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  WHERE i.i_category <> 'Books'
  GROUP BY ALL
)
SELECT i_color, d_moy, (SELECT SUM(row_count) FROM stg_tpcds_archive_log) / NULLIF(mn, 0) AS m0
FROM s
WHERE m0 IS NOT NULL
