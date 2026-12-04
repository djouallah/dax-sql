-- Countries of the Europe region with their count of sales rows (countries without sales dropped)
SELECT c.Country, COUNT(*)
FROM Sales AS s
JOIN Store AS st ON st.StoreKey = s.StoreKey
JOIN Country AS c ON c.CountryKey = st.CountryKey
JOIN Region AS r ON r.RegionKey = c.RegionKey
WHERE r.Region = 'Europe'
GROUP BY c.Country
ORDER BY lower(c.Country)
