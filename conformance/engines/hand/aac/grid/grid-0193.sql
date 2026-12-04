-- fixed decimal results: 4 places
SELECT r.Region,
  (SELECT sum(d.RegCapMW) FROM dim_duid d WHERE d.Region = r.Region) AS x,
  (SELECT round(sum(h.price * h.intervals)::DOUBLE / nullif(sum(h.intervals), 0), 4) FROM fct_region_hourly h WHERE h.REGIONID = r.Region) AS y
FROM dim_region r
