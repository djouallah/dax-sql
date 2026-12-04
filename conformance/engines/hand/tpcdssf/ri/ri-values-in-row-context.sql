-- the item filter reaches neither ship_mode nor date_dim: each category sees them whole.
-- item has its blank row (Direct Lake: the promotion -> item relationship does not rely on integrity),
-- and these measures are not blank there either
with c as (select i_category from item union select null),
sm as (select count(distinct sm_type) + max(case when sm_type is null then 1 else 0 end) as n from ship_mode),
dq as (select count(distinct d_qoy) + max(case when d_qoy is null then 1 else 0 end) as n from date_dim)
select c.i_category, sm.n, dq.n, sm.n from c, sm, dq
