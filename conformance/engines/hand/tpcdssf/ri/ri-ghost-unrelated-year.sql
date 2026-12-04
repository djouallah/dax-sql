-- by year: every year shows (the archive log does not reach date_dim), the date ghost (store_sales
-- rows with no date row) only for its store_sales rows. In the ghost's group an aggregate of a table
-- that does not reach date_dim is blank until a store_sales aggregate is read before it.
with f as (
  select d.d_date_sk_1 is null as ghost, d.d_year, s.ss_net_profit, s.ss_ext_sales_price
  from store_sales s left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1
), np as (select ghost, d_year, sum(ss_net_profit) as np, sum(ss_ext_sales_price) as rev from f group by all),
ar as (select sum(row_count) as ar, max(row_count) as mx from stg_tpcds_archive_log),
real as (
  select y.d_year, n.np, n.rev, ar.ar, ar.mx
  from (select distinct d_year from date_dim) y
  left join np n on not n.ghost and n.d_year is not distinct from y.d_year
  cross join ar
)
select d_year, np, rev,
  case when np is null then mx when mx is null then np else greatest(mx, np) end,
  ar, ar + coalesce(np, 0),
  case when np is null or np = 0 then null else ar / np end
from real
union all
select null, n.np, null,
  case when n.np < 0 then null else n.np end,  -- MAX(BLANK, x): blank compares as 0
  null, n.np, null
from np n where n.ghost
