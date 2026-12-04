-- every customer name (the blank row merges with the blank name), its dense rank in text order
-- (the blank first, then the empty string), and whether it is blank
WITH n AS (SELECT Customer FROM Customer UNION SELECT NULL)
SELECT Customer,
  DENSE_RANK() OVER (ORDER BY Customer COLLATE en_us NULLS FIRST) AS rnk,
  Customer IS NULL AS is_blank
FROM n
ORDER BY rnk, is_blank
