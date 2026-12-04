-- Per category: average sale (a decimal, to 4 places); customers in an empty date range (blank); the target total over the
-- count of its helmets and caps.
WITH k AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
r AS (
  SELECT k.Category,
         (SELECT round(avg(s.Amount), 4) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
          JOIN Category x ON x.CategoryKey = p.CategoryKey WHERE x.Category = k.Category) AS m0,
         NULL::BIGINT AS m1,
         (SELECT sum(Target) FROM CityTarget)
           / nullif((SELECT count(*) FROM Product p JOIN Category x ON x.CategoryKey = p.CategoryKey
                     WHERE x.Category = k.Category AND p.Name IN ('Helmet', 'Cap')), 0) AS m2
  FROM k)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
