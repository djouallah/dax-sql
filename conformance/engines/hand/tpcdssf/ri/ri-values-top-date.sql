with v as (select count(distinct d_qoy) + max(case when d_qoy is null then 1 else 0 end) as n, count(distinct d_qoy) as nb from date_dim)
select n, n, n, nb from v
