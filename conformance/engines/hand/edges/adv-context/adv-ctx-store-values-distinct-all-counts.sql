-- Store's blank row: VALUES and ALL count it, DISTINCT, ALLNOBLANKROW and the table do not
WITH n AS (SELECT COUNT(DISTINCT Store) AS names, COUNT(*) AS rows_, COUNT(DISTINCT StoreKey) AS keys FROM Store)
SELECT names + 1, names, names + 1, names, rows_, rows_ + 1, rows_ + 1, keys FROM n
