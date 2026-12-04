-- by item class (three, through TREATAS: item's ghost fails) and education status (with
-- customer_demographics' ghost), the promotion names (and promotion's ghost) whose test holds.
-- SUM/MIN of a column (no measure) has no context transition: the group's, the same for every
-- promotion name. [Catalog Sales Quantity] is a measure: per name, and per promotion's ghost
-- (catalog rows with no promotion row). An IF in the test: promotion's ghost is not one of the rows,
-- and in customer_demographics' ghost group its else branch (the catalog measure) is blank.
with s as (
  select i.i_class as cls, cd.cd_demo_sk is null as cg, cd.cd_education_status as e,
    p.p_promo_sk is null as pg, p.p_promo_name as pn, s.ss_net_profit as v
  from store_sales s
  join item i on s.ss_item_sk = i.i_item_sk and i.i_class in ('monitors', 'pop', 'fishing')
  left join customer_demographics cd on s.ss_cdemo_sk = cd.cd_demo_sk
  left join promotion p on s.ss_promo_sk = p.p_promo_sk
), c as (
  select i.i_class as cls, cd.cd_demo_sk is null as cg, cd.cd_education_status as e,
    p.p_promo_sk is null as pg, p.p_promo_name as pn, c.cs_quantity as q
  from catalog_sales c
  join item i on c.cs_item_sk = i.i_item_sk and i.i_class in ('monitors', 'pop', 'fishing')
  left join customer_demographics cd on c.cs_bill_cdemo_sk = cd.cd_demo_sk
  left join promotion p on c.cs_promo_sk = p.p_promo_sk
),
cls as (select distinct i_class as cls from item where i_class in ('monitors', 'pop', 'fishing')),
edu as (select distinct false as cg, cd_education_status as e from customer_demographics
        union all select distinct true, null from s where cg),
promo as (select distinct false as pg, p_promo_name as pn from promotion union all select true, null),
cc as (select cls, cg, e, pg, pn, sum(q) as cq from c group by all),
grid as (
  select k.cls, d.cg, d.e, pr.pg, pr.pn, cc.cq
  from cls k cross join edu d cross join promo pr
  left join cc on cc.cls = k.cls and cc.cg = d.cg and cc.e is not distinct from d.e and cc.pg = pr.pg and cc.pn is not distinct from pr.pn
),
np as (select cls, cg, e, sum(v) as np, min(v) as mn from s group by all),
r as (
  select g.cls, g.cg, g.e,
    nullif(count(*) filter (where not g.pg and (case when coalesce(n.np, 0) > 100 then coalesce(n.mn, 0) when g.cg then null else coalesce(g.cq, 0) end) > 0), 0) as m0,
    nullif(count(*) filter (where not g.pg and coalesce(n.np, 0) > 100), 0) as a,
    nullif(count(*) filter (where coalesce(g.cq, 0) > 0), 0) as b,
    nullif(count(*) filter (where not g.pg and coalesce(n.mn, 0) > 0), 0) as c
  from grid g left join np n on n.cls = g.cls and n.cg = g.cg and n.e is not distinct from g.e
  group by all
)
select r.cls, r.e, m0, a, b, c, np.np
from r left join np on np.cls = r.cls and np.cg = r.cg and np.e is not distinct from r.e
where coalesce(m0, a, b, c, np.np) is not null
