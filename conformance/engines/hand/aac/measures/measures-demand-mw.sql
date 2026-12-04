-- IF(COUNT(demand) = COUNTROWS(fct_region), SUM(demand)) per region and time of 2026-08-13.
SELECT REGIONID, time, sum(demand) FROM fct_region WHERE date = DATE '2026-08-13'
GROUP BY REGIONID, time HAVING count(demand) = count(*) AND sum(demand) IS NOT NULL
