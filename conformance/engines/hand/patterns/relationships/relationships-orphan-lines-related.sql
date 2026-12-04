-- Sales lines whose product or customer is missing, with what they reach.
SELECT s."Order Number", s."Line Number", s.ProductKey, s.CustomerKey, c.Category, cu.Country, cur.Currency
FROM Sales s LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
LEFT JOIN Customer cu USING (CustomerKey) LEFT JOIN Currency cur USING (CurrencyCode)
WHERE p.Product IS NULL OR cu.Customer IS NULL
ORDER BY 1, 2
