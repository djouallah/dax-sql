-- dim_duid is on the one side of relationships (fct_summary, fct_curtailment, ...): Direct Lake gives it
-- a blank row, whose COUNTROWS is blank; BLANK * 2 is blank, BLANK + 1 is 1, so that row stays
WITH t AS (SELECT Storage, 1 AS real FROM dim_duid UNION ALL SELECT NULL, NULL),
     g AS (SELECT Storage, nullif(count(real), 0) AS n FROM t GROUP BY Storage)
SELECT Storage, n * 2 AS a, coalesce(n, 0) + 1 AS b, n AS c FROM g
WHERE n IS NOT NULL OR coalesce(n, 0) + 1 IS NOT NULL
