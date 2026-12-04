-- the query column TRIM(Customer[Customer]): spaces off both ends, inner runs to one; a blank name
-- stays blank (its length blank). By it: the customers, the longest trimmed name, the keys in order
WITH c AS (
  SELECT CustomerKey, regexp_replace(trim(Customer, ' '), ' +', ' ', 'g') AS clean FROM Customer)
SELECT clean, COUNT(*), MAX(length(clean)), string_agg(CAST(CustomerKey AS VARCHAR), ',' ORDER BY CustomerKey) AS keys
FROM c GROUP BY clean
ORDER BY clean COLLATE en_us NULLS FIRST, keys
