-- no CALCULATE: no context transition, every row counts the whole fact table
select t.sm_type, (select nullif(count(*), 0) from catalog_sales) as n
from (select distinct sm_type from ship_mode) t
