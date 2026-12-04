-- On Direct Lake, the one side of a relationship (customers, for orders, returns and visits) always
-- has its blank row: VALUES counts it whatever the many sides hold, DISTINCT counts only the stored keys.
WITH k AS (SELECT DISTINCT customer_id FROM customers)
SELECT (SELECT COUNT(*) FROM k) + CASE WHEN EXISTS (SELECT 1 FROM k WHERE customer_id IS NULL OR customer_id = '') THEN 0 ELSE 1 END
       - (SELECT COUNT(*) FROM k) AS customers
