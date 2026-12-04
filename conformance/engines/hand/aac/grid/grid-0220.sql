-- each fact on its own per region of dim_region
WITH g AS (SELECT Region FROM dim_region),
     x AS (SELECT REGIONID, round(sum(wind_available) / 12, 4) AS x FROM fct_region WHERE REGIONID IN (SELECT Region FROM dim_region) GROUP BY REGIONID),
     y AS (SELECT REGIONID, min(price) AS y FROM fct_region_daily WHERE REGIONID IN (SELECT Region FROM dim_region) GROUP BY REGIONID)
SELECT g.Region, x.x, y.y FROM g LEFT JOIN x ON x.REGIONID = g.Region LEFT JOIN y ON y.REGIONID = g.Region
