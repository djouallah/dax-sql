-- Colors (the Product blank row too): overwrite = red and blue sales everywhere, keep = the
-- color's own sales when it is red or blue.
WITH s AS (SELECT p.Color, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS sales,
    (SELECT SUM(amt) FROM s WHERE s.Color IN ('Red', 'Blue')) AS ow,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND s.Color IN ('Red', 'Blue')) AS kp
  FROM c)
SELECT * FROM m WHERE sales IS NOT NULL OR ow IS NOT NULL OR kp IS NOT NULL
