-- by store city: every city shows (catalog_sales' total does not reach store), the store ghost
-- (store_sales rows with no store) only for its store_sales rows. In the ghost's group an aggregate
-- of a table that does not reach store is blank until a store_sales aggregate is read before it.
with np as (
  select st.s_store_sk is null as ghost, st.s_city, sum(s.ss_net_profit) as np
  from store_sales s left join store st on s.ss_store_sk = st.s_store_sk
  group by all
), cs as (select sum(cs_quantity) as cs, max(cs_quantity) as maxcs from catalog_sales),
ar as (select sum(row_count) as ar from stg_tpcds_archive_log),
real as (
  select c.s_city, n.np, cs.cs, cs.maxcs, ar.ar
  from (select distinct s_city from store) c
  left join np n on not n.ghost and n.s_city is not distinct from c.s_city
  cross join cs cross join ar
)
select s_city, np, cs, maxcs,
  case when cs = 0 then null else round(coalesce(np, 0) / cs, 4) end,
  case when np is null or np = 0 then null else cs / np end,
  coalesce(np, 0) + cs, coalesce(np, 0) * cs,
  case when np is null then maxcs else greatest(maxcs, np) end,
  case when np is null or np = 0 then null else ar / np end,
  ar + coalesce(np, 0)
from real
union all
select null, n.np, null, null,
  case when cs.cs = 0 then null else round(n.np / cs.cs, 4) end,
  null,
  n.np + cs.cs, n.np * cs.cs,
  case when n.np < 0 then null else n.np end,  -- MAX(BLANK, x): blank compares as 0 and wins over a negative
  null,
  n.np
from np n cross join cs where n.ghost
