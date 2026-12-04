-- SUMMARIZE('Sales', 'Country'[Country], ABS(CALCULATE(DISTINCTCOUNT('Customer'[City]),
-- ALLSELECTED('StoreProfile'[Format])))): per country of the sales (blank: a store of no known
-- country or no known store), the distinct cities of those sales' customers (a customer's blank city counts, the Customer blank row's does not)
SELECT co.Country, COUNT(DISTINCT CASE WHEN c.CustomerKey IS NOT NULL THEN COALESCE(c.City, chr(1)) END) AS m0
FROM Sales x
LEFT JOIN Store st ON st.StoreKey = x.StoreKey
LEFT JOIN Country co ON co.CountryKey = st.CountryKey
LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
GROUP BY co.Country
