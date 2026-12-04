select
  (select nullif(count(*), 0) from store_sales),
  (select nullif(count(*), 0) from store_sales where ss_sold_date_sk is null),
  (select nullif(count(*), 0) from catalog_sales),
  (select nullif(count(*), 0) from catalog_sales where cs_ship_mode_sk is null)
