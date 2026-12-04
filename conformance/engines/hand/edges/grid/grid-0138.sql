-- NOT(StoreKey = "ZZZ-00") (case-insensitive; a blank StoreKey is unequal, so kept) and a date floor
SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
WHERE (t.StoreKey IS NULL OR lower(t.StoreKey) <> lower('ZZZ-00'))
  AND t."Date" >= DATE '2024-11-01'
GROUP BY t.Brand
