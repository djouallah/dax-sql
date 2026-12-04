-- Every gender (and Customer's blank row): the sales from 2023-06-06 to 2024-05-24 of the gender's
-- customers whose sales in that period fall in a segment (a blank amount counts as 0).
WITH g AS (SELECT Gender FROM Customer UNION SELECT NULL),
     cs AS (SELECT c.Gender, c.CustomerKey, sum(s.Quantity * s."Net Price") AS amt
            FROM Sales s JOIN Customer c USING (CustomerKey)
            WHERE s."Order Date" BETWEEN DATE '2023-06-06' AND DATE '2024-05-24' GROUP BY ALL),
     a AS (SELECT Gender, sum(amt) AS amt FROM cs
           WHERE EXISTS (SELECT 1 FROM Segments sg WHERE coalesce(cs.amt, 0) >= sg."Min Sales" AND coalesce(cs.amt, 0) < sg."Max Sales")
           GROUP BY 1)
SELECT g.Gender, a.amt FROM g LEFT JOIN a ON a.Gender IS NOT DISTINCT FROM g.Gender
