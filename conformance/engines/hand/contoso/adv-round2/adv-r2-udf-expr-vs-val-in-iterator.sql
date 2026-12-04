-- Per city (with Customer's blank row): the average of its customers' sales (blanks skipped); the city's sales.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     pc AS (SELECT c.City, c.Customer, sum(s.Amount) AS v FROM Customer c LEFT JOIN Sales s USING (CustomerKey) GROUP BY c.City, c.Customer),
     r AS (SELECT ci.City,
             (SELECT avg(v) FROM pc WHERE pc.City IS NOT DISTINCT FROM ci.City) AS e,
             (SELECT CASE WHEN count(*) > 0 THEN (SELECT sum(v) FROM pc p2 WHERE p2.City IS NOT DISTINCT FROM ci.City) END
              FROM pc WHERE pc.City IS NOT DISTINCT FROM ci.City) AS v
           FROM cities ci)
SELECT * FROM r WHERE e IS NOT NULL OR v IS NOT NULL ORDER BY City NULLS FIRST
