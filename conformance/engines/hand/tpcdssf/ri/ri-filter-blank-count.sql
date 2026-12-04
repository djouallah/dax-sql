-- dimension members only (no ghost in VALUES/ALL); COUNTROWS of nothing is blank
select
  (select nullif(count(*), 0) from (select distinct sm_type from ship_mode) where sm_type is null or sm_type = ''),
  (select nullif(count(*), 0) from (select distinct sm_type from ship_mode) where sm_type is null or sm_type = ''),
  (select nullif(count(*), 0) from (select distinct d_year from date_dim) where d_year is null)
