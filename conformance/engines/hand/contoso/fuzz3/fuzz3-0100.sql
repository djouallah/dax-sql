-- Role Paris: Customer holds Paris only. Each city: the product names (blank row too) twice; top 3.
WITH ci AS (SELECT DISTINCT City FROM Customer WHERE City = 'Paris'),
n AS (SELECT 2 * (SELECT count(DISTINCT Name) + 1 FROM Product) AS n)
SELECT City, n FROM ci, n QUALIFY rank() OVER (ORDER BY n DESC, City ASC NULLS FIRST) <= 3
