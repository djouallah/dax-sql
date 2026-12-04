-- 100 * AVERAGEX(IF(price < 0, 1, 0)): a blank price compares as 0
SELECT REGIONID, 100 * avg(CASE WHEN coalesce(price, 0) < 0 THEN 1 ELSE 0 END) FROM fct_region_daily GROUP BY ALL
