-- comparisons fail on the ghost; NOT(<) is >=
select
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_date_sk_1 is not null and coalesce(g.d_date, date '1899-12-30') >= date '2024-01-01'),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_date_sk_1 is not null and coalesce(g.d_date, date '1899-12-30') < date '2024-01-01'),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_date_sk_1 is not null and coalesce(g.d_date, date '1899-12-30') >= date '2024-01-01')
