-- By color (with Product's blank row): its products by price descending; every city (a Product filter
-- does not reach Customer; with Customer's blank row); the customers who bought the color.
WITH k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
pr AS (SELECT ProductKey, Name, Color, Price FROM Product UNION ALL SELECT NULL, NULL, NULL, NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
g AS (SELECT k.Color,
        (SELECT string_agg(coalesce(Name, ''), ',' ORDER BY coalesce(Price, 0) DESC) FROM pr WHERE pr.Color IS NOT DISTINCT FROM k.Color) AS names,
        (SELECT string_agg(coalesce(City, ''), ',' ORDER BY coalesce(City, '')) FROM ci) AS cities,
        (SELECT string_agg(Customer, ',' ORDER BY Customer) FROM (
            SELECT DISTINCT c.Customer FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
            JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color IS NOT DISTINCT FROM k.Color)) AS buyers
      FROM k)
SELECT Color, nullif(names, ''), nullif(cities, ''), nullif(buyers, '') FROM g
WHERE nullif(names, '') IS NOT NULL OR nullif(cities, '') IS NOT NULL OR nullif(buyers, '') IS NOT NULL
ORDER BY Color NULLS FIRST
