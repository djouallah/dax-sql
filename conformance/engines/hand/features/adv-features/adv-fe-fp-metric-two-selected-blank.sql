-- two metrics picked: SELECTEDVALUE has no value, the SWITCH none of its branches (blank)
SELECT st.Country, CAST(NULL AS DOUBLE) AS two, SUM(s.Quantity) AS quantity, SUM(s.Amount) - SUM(s.Cost) AS by_fields
FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
GROUP BY st.Country ORDER BY st.Country IS NOT NULL, lower(st.Country)
