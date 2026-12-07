-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 53)
-- roles: Europe
SELECT Region.Region, Target.Brand, AVG(Sales.Discount) AS a1
FROM model
WHERE (Product.Brand = 'Contoso' OR StoreProfile.Manager = 'Hélène Lefèvre') AND (Product.Brand = 'Fabrikam' OR (Product.Color = 'White' OR (Region.Region = 'Asia Pacific' OR Product.Product NOT IN ('Café Crème Mug'))))
GROUP BY ALL
HAVING a1 > 0
