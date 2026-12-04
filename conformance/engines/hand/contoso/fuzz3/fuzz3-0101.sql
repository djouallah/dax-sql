WITH r AS (SELECT Color, count(*) AS m0 FROM Product GROUP BY Color)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
