-- by the fact's own StoreKey (the empty string a value of its own, apart from blank): lines, and
-- the stores those lines reach (none for unknown, empty and blank keys)
SELECT x.StoreKey, COUNT(*) AS lines, NULLIF(COUNT(DISTINCT st.StoreKey), 0)
FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey
GROUP BY x.StoreKey
ORDER BY x.StoreKey COLLATE en_us NULLS FIRST, lines
