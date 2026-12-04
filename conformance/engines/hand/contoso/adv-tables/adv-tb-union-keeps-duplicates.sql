-- VALUES(Product[Color]) has Product's blank row (one side of sales_product, returns_product)
WITH c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL)
SELECT Color FROM c UNION ALL SELECT Color FROM c UNION ALL SELECT 'Red'
