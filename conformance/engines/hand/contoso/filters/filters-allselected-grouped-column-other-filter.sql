-- Names of red products; ALLSELECTED(Product[Name]) is every name (blank row included): no shadow, no filter on Name.
SELECT DISTINCT p.Name, (SELECT count(*) FROM (SELECT DISTINCT Name FROM Product UNION SELECT NULL))
FROM Product p WHERE p.Color = 'Red'
