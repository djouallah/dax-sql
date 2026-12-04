-- Store's blank row: VALUES and ALL count it, DISTINCT and ALLNOBLANKROW do not
WITH n AS (SELECT COUNT(*) AS rows_, COUNT(DISTINCT StoreKey) AS keys FROM Store)
SELECT rows_ + 1, rows_, rows_ + 1, rows_, keys + 1, keys FROM n
