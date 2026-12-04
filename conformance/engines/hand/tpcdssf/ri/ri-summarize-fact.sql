-- the fact's rows grouped by the year they find; a key with no date_dim row lands in the blank year
select d.d_year, count(*) as n
from store_sales s left join date_dim d on d.d_date_sk_1 = s.ss_sold_date_sk
group by d.d_year
