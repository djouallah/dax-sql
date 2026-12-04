-- by the fact's StoreKey and the country its store is in (Country's blank row for unknown, empty
-- and blank keys): lines and quantity
SELECT x.StoreKey, c.Country, COUNT(*) AS lines, SUM(x.Quantity)
FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey
LEFT JOIN Country c ON c.CountryKey = st.CountryKey
GROUP BY x.StoreKey, c.Country
ORDER BY x.StoreKey COLLATE en_us NULLS FIRST, c.Country COLLATE en_us NULLS FIRST, lines
