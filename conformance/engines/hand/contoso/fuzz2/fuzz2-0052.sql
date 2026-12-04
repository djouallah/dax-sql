-- The share of category at the total (sales over sales, every product) over the rounded product count.
WITH t AS (SELECT sum(Amount) AS v FROM Sales),
sh AS (SELECT CASE WHEN t.v <> 0 THEN t.v / t.v END AS v FROM t),
pc AS (SELECT round(count(*), 0) AS v FROM Product)
SELECT coalesce(CASE WHEN pc.v <> 0 THEN sh.v / pc.v END, 0) FROM sh, pc
