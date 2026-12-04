-- product keys and the blank row's blank key (0 in arithmetic; MOD of a blank is blank): MOD takes the divisor's sign,
-- QUOTIENT truncates
WITH k AS (SELECT ProductKey FROM Product UNION SELECT NULL),
v AS (SELECT ProductKey, COALESCE(ProductKey, 0) AS x FROM k)
SELECT ProductKey,
  (x - 10) - 3 * floor((x - 10) / 3),
  ProductKey - (-4) * floor(ProductKey / -4),
  trunc((x - 10) / 4)
FROM v
ORDER BY ProductKey NULLS FIRST
