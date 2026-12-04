-- RELATED of a fact row whose key finds no date_dim row is blank
select
  (select nullif(count(*), 0) from store_sales s left join date_dim d on d.d_date_sk_1 = s.ss_sold_date_sk where d.d_year is null),
  (select nullif(count(*), 0) from store_sales s join date_dim d on d.d_date_sk_1 = s.ss_sold_date_sk where d.d_year = 2024)
