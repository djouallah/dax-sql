-- the blank row's State is blank, <> 'Tasmania'
SELECT r.Region, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_region r ON r.Region = f.REGIONID
WHERE coalesce(r.State, '') <> 'Tasmania' GROUP BY r.Region
