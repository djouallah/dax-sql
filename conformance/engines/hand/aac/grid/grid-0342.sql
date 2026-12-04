-- per REGIONID and the total (REGIONID blank), the total last
SELECT REGIONID, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY ROLLUP (REGIONID)
ORDER BY grouping(REGIONID), REGIONID NULLS FIRST
