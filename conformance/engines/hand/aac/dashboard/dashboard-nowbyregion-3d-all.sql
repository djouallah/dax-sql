-- fct_region's columns are filtered: the 5-minute rows of 2026-08-11 at 12:00 per region. [Average price] and
-- [Net interchange MW] are AVERAGEs; [Demand MW] sums demand only when no row's demand is blank.
SELECT REGIONID AS region,
       round(avg(price), 4)::DECIMAL(19, 4) AS price,
       CASE WHEN count(demand) = count(*) THEN sum(demand) END AS demand,
       avg(net_interchange)::DOUBLE AS net
FROM fct_region
WHERE date = DATE '2026-08-11' AND time = 1200
GROUP BY REGIONID
HAVING count(price) > 0 OR count(demand) = count(*) AND count(demand) > 0 OR count(net_interchange) > 0
ORDER BY region
