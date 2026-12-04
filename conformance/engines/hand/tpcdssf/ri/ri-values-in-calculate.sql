-- ship_mode has no blank row of its own; an item filter does not reach it (single direction);
-- CROSSFILTER BOTH with no filter on catalog_sales does not filter ship_mode either
with v as (select count(distinct sm_type) + max(case when sm_type is null then 1 else 0 end) as n from ship_mode)
select (select n from v), (select n from v), (select n from v)
