SELECT time, round(sum(solar_available)::DOUBLE / 12, 4) FROM fct_region
WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13'
GROUP BY ALL HAVING sum(solar_available) IS NOT NULL
