-- by year, the ghost (no date row) a group of its own, blank year
select d.d_year, count(*) from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1 group by d.d_year
