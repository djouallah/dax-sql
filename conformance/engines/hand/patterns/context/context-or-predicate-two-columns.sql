-- Colors (the Product blank row too): red-or-Contoso sales everywhere (the color filter
-- overwritten), and kept: the color's own sales among red-or-Contoso products.
WITH s AS (SELECT p.Color, p.Brand, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS sales,
    (SELECT SUM(amt) FROM s WHERE s.Color = 'Red' OR s.Brand = 'Contoso') AS ow,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND (s.Color = 'Red' OR s.Brand = 'Contoso')) AS kp
  FROM c)
SELECT * FROM m WHERE sales IS NOT NULL OR ow IS NOT NULL OR kp IS NOT NULL
