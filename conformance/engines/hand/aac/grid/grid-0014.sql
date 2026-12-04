-- per Region and the total (Region blank), the total last
SELECT Region, sum(StorageMWh) AS v FROM dim_duid GROUP BY ROLLUP (Region)
ORDER BY grouping(Region), Region
