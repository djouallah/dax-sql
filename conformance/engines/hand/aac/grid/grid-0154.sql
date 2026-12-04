-- dim_duid is on the one side of relationships: its blank row gives a blank Renewable, where
-- only b (BLANK + 1 = 1) is not blank, so the row stays
WITH g AS (SELECT Renewable, count(*) AS n FROM dim_duid GROUP BY Renewable),
     k AS (SELECT Renewable FROM dim_duid UNION SELECT NULL)
SELECT k.Renewable, g.n * 2 AS a, coalesce(g.n, 0) + 1 AS b, g.n AS c
FROM k LEFT JOIN g ON g.Renewable IS NOT DISTINCT FROM k.Renewable
