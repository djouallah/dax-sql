-- = and IN fail on the ghost, <> and NOT IN pass
with g as (select c.*, m.sm_ship_mode_sk, m.sm_type from catalog_sales c left join ship_mode m on c.cs_ship_mode_sk = m.sm_ship_mode_sk)
select
  (select nullif(count(*), 0) from g where sm_ship_mode_sk is not null and sm_type = 'EXPRESS'),
  (select nullif(count(*), 0) from g where sm_ship_mode_sk is null or coalesce(sm_type, '') <> 'EXPRESS'),
  (select nullif(count(*), 0) from g where sm_ship_mode_sk is null or coalesce(sm_type, '') not in ('EXPRESS', 'LIBRARY', 'REGULAR')),
  (select nullif(count(*), 0) from g where sm_ship_mode_sk is not null and sm_type in ('OVERNIGHT', 'TWO DAY', 'NEXT DAY'))
