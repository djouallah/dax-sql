-- SUMMARIZECOLUMNS(Country, Product, MAX('Sales'[Discount])) with Customer's filters removed (none)
SELECT co.Country, p.Product, MAX(x.Discount) AS m0
FROM Sales x
LEFT JOIN Store st ON st.StoreKey = x.StoreKey
LEFT JOIN Country co ON co.CountryKey = st.CountryKey
LEFT JOIN Product p ON p.ProductKey = x.ProductKey
GROUP BY co.Country, p.Product
HAVING MAX(x.Discount) IS NOT NULL
