-- Flow MW per link: a link dim_interconnector lacks falls in the blank row (NULL).
SELECT d.interconnector, round(avg(f.mw), 4) FROM fct_interconnector f LEFT JOIN dim_interconnector d ON d.interconnector = f.interconnector
GROUP BY d.interconnector HAVING round(avg(f.mw), 4) IS NOT NULL
