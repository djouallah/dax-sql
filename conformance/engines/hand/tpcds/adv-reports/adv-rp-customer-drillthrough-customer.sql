-- Customer 21's tickets by ticket, date, store name and item brand, with the total row: revenue and quantity.
-- Rows whose date, store or item key finds no row keep blank columns there (the ghost member).
WITH f AS (SELECT ss_ticket_number, d_date, s_store_name, i_brand, ss_ext_sales_price, ss_quantity FROM store_sales
  LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 LEFT JOIN store ON ss_store_sk = s_store_sk LEFT JOIN item ON ss_item_sk = i_item_sk
  WHERE ss_customer_sk = 21),
x AS (SELECT ss_ticket_number, d_date, s_store_name, i_brand, false AS t, sum(ss_ext_sales_price) AS rev, sum(ss_quantity) AS q FROM f GROUP BY ALL
  UNION ALL SELECT NULL, NULL, NULL, NULL, true, sum(ss_ext_sales_price), sum(ss_quantity) FROM f)
SELECT * FROM x WHERE coalesce(rev, q) IS NOT NULL
ORDER BY t DESC, ss_ticket_number NULLS FIRST, d_date NULLS FIRST, lower(s_store_name) NULLS FIRST, lower(i_brand) NULLS FIRST
