-- the Thousands item (Sales Local / 1000, a fixed decimal: four places) and Sales Local itself, per country with sales
SELECT st.Country, CAST(round(CAST(SUM(s.Amount) / 1000 AS DECIMAL(24, 8)), 4) AS DOUBLE) AS thousands, SUM(s.Amount) AS value
FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
GROUP BY st.Country
ORDER BY st.Country IS NOT NULL, lower(st.Country)
