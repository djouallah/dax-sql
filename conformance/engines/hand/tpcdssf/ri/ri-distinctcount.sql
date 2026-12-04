-- DISTINCTCOUNT counts the blank key as a value; NOBLANK does not. A fact filter does not reach
-- date_dim (single direction); CROSSFILTER BOTH does: the years of date_dim rows the facts find.
select
  (select count(distinct ss_sold_date_sk) + max(case when ss_sold_date_sk is null then 1 else 0 end) from store_sales),
  (select nullif(count(distinct ss_sold_date_sk), 0) from store_sales),
  (select count(distinct d_year) + max(case when d_year is null then 1 else 0 end) from date_dim),
  (select count(distinct d.d_year) + coalesce(max(case when d.d_year is null then 1 else 0 end), 0)
     from date_dim d where d.d_date_sk_1 in (select ss_sold_date_sk from store_sales))
