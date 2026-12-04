-- by education status, customer_demographics' ghost (store_sales rows with no cd row) a group of
-- its own. pct = np over np with item's filters removed (none here). In the ghost's group the
-- archive log (does not reach cd) is blank when read before a store_sales aggregate.
-- DISTINCTCOUNT counts a blank customer as one value.
with f as (
  select cd.cd_demo_sk is null as ghost, cd.cd_education_status as e, s.ss_net_profit, s.ss_customer_sk
  from store_sales s left join customer_demographics cd on s.ss_cdemo_sk = cd.cd_demo_sk
), g as (
  select ghost, e, sum(ss_net_profit) as np,
    count(distinct ss_customer_sk) + max(case when ss_customer_sk is null then 1 else 0 end) as dc
  from f group by all
), ar as (select sum(row_count) as ar from stg_tpcds_archive_log),
p as (select *, case when np is null or np = 0 then null else np / np end as pct from g)
select e, np, np, pct,
  case when ghost or pct is null or pct = 0 then null else ar / pct end,
  case when ghost or np is null or np = 0 then null else ar / np end,
  dc
from p cross join ar
