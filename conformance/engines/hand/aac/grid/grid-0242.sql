-- (Region, Owner) pairs that have units
SELECT r.Region, d.Owner, sum(d.RegCapMW) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region
GROUP BY r.Region, d.Owner
