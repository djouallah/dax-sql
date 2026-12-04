select
  (select count(*) from date_dim), (select count(*) from date_dim), (select count(*) from date_dim),
  (select count(*) from ship_mode), (select count(*) from ship_mode)
