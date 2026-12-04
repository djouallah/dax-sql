-- ADDMISSINGITEMS over SUMMARIZECOLUMNS(Product[Color], [Returned]): every value of Product[Color],
-- the blank row included (Product is on the one side of sales_product and returns_product, so on
-- Direct Lake it has its blank row), with the returned quantity of its products (blank when none).
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     r AS (SELECT p.Color, sum(x.ReturnQty) AS returned
           FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey GROUP BY p.Color)
SELECT c.Color, r.returned
FROM colors c LEFT JOIN r ON r.Color IS NOT DISTINCT FROM c.Color
ORDER BY c.Color NULLS FIRST
