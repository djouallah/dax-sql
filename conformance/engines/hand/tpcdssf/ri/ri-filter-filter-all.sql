-- <> passes on the ghost, and so does FILTER(ALL(c), TRUE())
select
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_date_sk_1 is null or coalesce(g.d_year, 0) <> 2024),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_date_sk_1 is null or coalesce(g.d_year, 0) <> 2024),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g)
