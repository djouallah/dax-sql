select m.sm_type, count(*) from catalog_sales c left join ship_mode m on c.cs_ship_mode_sk = m.sm_ship_mode_sk group by m.sm_type
