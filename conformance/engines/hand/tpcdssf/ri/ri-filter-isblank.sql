-- blank tests pass on the ghost
select
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_year is null),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_year is null),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_year is null),
  (select nullif(count(*), 0) from (select s.*, d.d_date_sk_1, d.d_date, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1) g where g.d_year is not null)
