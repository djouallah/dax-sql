-- Customer does not filter Budget: the average of all budgets on every (gender, country) pair,
-- the blank row of Customer included.
WITH g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL),
     c AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL)
SELECT g.Gender, c.Country, (SELECT CAST(sum(Budget) / count(Budget) AS DECIMAL(18,4)) FROM Budget) FROM g, c
