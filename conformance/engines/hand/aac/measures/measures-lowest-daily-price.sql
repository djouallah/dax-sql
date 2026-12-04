SELECT REGIONID, min(price) FROM fct_region_daily GROUP BY ALL HAVING min(price) IS NOT NULL
