-- no CALCULATE: no context transition, every row counts the whole fact table
select y.d_year, (select nullif(count(*), 0) from store_sales) as n
from (select distinct d_year from date_dim) y
