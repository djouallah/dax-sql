-- 0 with no target, else the count of customers named "Bob" or after.
SELECT CASE WHEN (SELECT sum(Target) FROM CityTarget) IS NULL THEN 0
            ELSE (SELECT count(DISTINCT Customer) FROM Customer WHERE Customer >= 'Bob') END
