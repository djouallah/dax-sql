-- Each city (blank row too): Product Count (Customer does not filter Product); top 2, city ascending.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
r AS (SELECT City, (SELECT nullif(count(*), 0) FROM Product) AS m0 FROM ci)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 DESC NULLS LAST, City ASC NULLS FIRST) <= 2
