-- a TREATAS list of values fails on the ghost
with g as (select s.*, d.d_date_sk_1, d.d_year from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1)
select
  (select nullif(count(*), 0) from g where d_date_sk_1 is not null and d_year in (2022, 2023, 2024, 2025, 2026, 2027)),
  (select nullif(count(*), 0) from g where d_date_sk_1 is not null and d_year in (2022, 2023, 2025, 2026, 2027))
