-- per year (with Date's blank row), the targets or 0 (never blank: every year kept); the lowest
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
t AS (SELECT d.Year, t.Target FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date"),
m AS (SELECT y.Year, COALESCE((SELECT SUM(Target) FROM t WHERE t.Year IS NOT DISTINCT FROM y.Year), 0) AS m0 FROM y),
r AS (SELECT *, rank() OVER (ORDER BY m0 ASC) AS rk FROM m)
SELECT Year, m0 FROM r WHERE rk = 1
