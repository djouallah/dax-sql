with v as (select count(distinct sm_type) + max(case when sm_type is null then 1 else 0 end) as n from ship_mode)
select n, n, n, (select count(distinct sm_ship_mode_sk) + max(case when sm_ship_mode_sk is null then 1 else 0 end) from ship_mode) from v
