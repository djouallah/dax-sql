SELECT date, round(sum(wind_available)::DOUBLE / 12, 4) FROM fct_region
WHERE date BETWEEN DATE '2026-07-30' AND DATE '2026-08-03'
GROUP BY ALL HAVING sum(wind_available) IS NOT NULL
