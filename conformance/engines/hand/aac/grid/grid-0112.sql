-- per State: storage of the units in its regions, lowest price of its regions
SELECT r.State,
  (SELECT sum(d.StorageMWh) FROM dim_duid d JOIN dim_region r2 ON d.Region = r2.Region WHERE r2.State IS NOT DISTINCT FROM r.State) AS x,
  (SELECT min(p.price) FROM fct_region p JOIN dim_region r2 ON p.REGIONID = r2.Region WHERE r2.State IS NOT DISTINCT FROM r.State) AS y
FROM dim_region r GROUP BY r.State
