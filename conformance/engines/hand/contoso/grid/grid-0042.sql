SELECT CategoryKey, count(*) FROM Product GROUP BY ROLLUP (CategoryKey) ORDER BY CategoryKey IS NULL, CategoryKey
