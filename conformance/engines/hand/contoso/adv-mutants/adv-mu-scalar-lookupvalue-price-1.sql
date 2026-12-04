-- LOOKUPVALUE: the one value of the matching rows, else the alternate result.
SELECT (SELECT CASE WHEN count(DISTINCT Price) = 1 THEN max(Price) ELSE -1 END FROM Product WHERE lower(Color) = lower('Red')),
       (SELECT CASE WHEN count(DISTINCT CategoryKey) = 1 THEN max(CategoryKey) ELSE -1 END FROM Product WHERE lower(Color) = lower('Black'))
