SELECT REGIONID, date, round(sum(wind_available) / 12, 4) AS v FROM fct_region GROUP BY REGIONID, date
