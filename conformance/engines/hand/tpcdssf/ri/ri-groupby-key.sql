-- groups by the date key, the ghost's (blank key) one of them; ISBLANK on the key passes on the ghost
with g as (select d.d_date_sk_1 as k from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1)
select (select nullif(count(*), 0) from (select k from g group by k)), (select nullif(count(*), 0) from g where k is null)
