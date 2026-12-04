-- every region; each fact on its own
WITH x AS (SELECT REGIONID, min(price) AS x FROM fct_region GROUP BY REGIONID),
     y AS (SELECT REGIONID, round(sum(price * intervals) / sum(intervals), 4) AS y FROM fct_region_hourly GROUP BY REGIONID)
SELECT r.Region, x.x, y.y FROM dim_region r
LEFT JOIN x ON x.REGIONID = r.Region LEFT JOIN y ON y.REGIONID = r.Region
