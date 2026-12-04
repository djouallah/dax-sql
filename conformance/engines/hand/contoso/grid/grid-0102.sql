-- Category's blank row groups the products whose CategoryKey has no category (none here)
SELECT c.CategoryKey, count(*)
FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.CategoryKey
