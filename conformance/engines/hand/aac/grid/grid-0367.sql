-- blank sorts lowest: last when descending
SELECT REGIONID, round(sum(wind_curtailed) / 12, 4) AS v FROM fct_region GROUP BY REGIONID
ORDER BY v DESC NULLS LAST, REGIONID NULLS FIRST
