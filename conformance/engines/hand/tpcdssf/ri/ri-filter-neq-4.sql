-- NOT IN passes on the ghost (fact rows whose date key finds no date_dim row)
select nullif(count(*), 0) from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1
where d.d_date_sk_1 is null or coalesce(d.d_year, 0) not in (2022, 2023, 2024, 2025)
