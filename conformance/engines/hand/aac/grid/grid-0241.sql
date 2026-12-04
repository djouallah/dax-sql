-- units off latitude -32.3714 (a blank latitude is 0, so kept), per region of the unit
SELECT r.Region, sum(d.StorageMWh) AS v FROM dim_duid d JOIN dim_region r ON r.Region = d.Region
WHERE coalesce(d.latitude, 0) <> -32.3714 GROUP BY r.Region
