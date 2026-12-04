-- IGNORE(1): rows kept by the count alone
select d.d_year, count(*), 1 from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1 group by d.d_year
