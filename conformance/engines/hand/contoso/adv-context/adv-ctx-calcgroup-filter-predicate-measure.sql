-- x2 (SELECTEDMEASURE() * 2) applies to the measure in FILTER's predicate, not to SUM or a variable.
WITH ps AS (SELECT p.ProductKey, sum(s.Amount) AS v FROM Product p LEFT JOIN Sales s USING (ProductKey) GROUP BY p.ProductKey)
SELECT (SELECT count(*) FROM ps WHERE coalesce(v, 0) > 300),
       (SELECT count(*) FROM ps WHERE coalesce(v * 2, 0) > 300),
       (SELECT sum(Amount) FROM Sales),
       (SELECT sum(Amount) FROM Sales)
