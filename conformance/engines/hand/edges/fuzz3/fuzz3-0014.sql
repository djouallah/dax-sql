-- SUMMARIZECOLUMNS(Country, Customer[City], months other than 7, Region = "Americas",
-- SUM(Discount)): the sales of the Americas' stores ordered outside July, by country and customer
-- city (no known customer: blank)
SELECT co.Country, c.City, SUM(x.Discount) AS m0
FROM Sales x
JOIN "Date" d ON d."Date" = x."Order Date"
JOIN Store st ON st.StoreKey = x.StoreKey
JOIN Country co ON co.CountryKey = st.CountryKey
JOIN Region r ON r.RegionKey = co.RegionKey
LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
WHERE d.Month IS DISTINCT FROM 7 AND r.Region = 'Americas'
GROUP BY co.Country, c.City
HAVING SUM(x.Discount) IS NOT NULL
