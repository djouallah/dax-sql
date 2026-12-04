SELECT r.Region,
  (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM dim_duid d WHERE d.Region = r.Region) AS x,
  (SELECT min(p.price) FROM fct_region_daily p WHERE p.REGIONID = r.Region) AS y
FROM dim_region r
