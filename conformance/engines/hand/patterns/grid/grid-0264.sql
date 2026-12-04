WITH g AS (
  SELECT b.CategoryKey AS fk, b.YearMonth AS fy, b.Budget AS fb, d."Month" AS m
  FROM Budget AS b LEFT JOIN "Date" AS d ON b.YearMonth = d.YearMonth
  WHERE true
), k AS (SELECT DISTINCT m, fy AS ym FROM g)
SELECT k.*, (
  SELECT SUM(bb.Budget) FROM Budget AS bb
  WHERE EXISTS (SELECT 1 FROM g
    WHERE NOT (g.fk IS NULL AND g.fy IS NULL AND g.fb IS NULL)
      AND g.m IS NOT DISTINCT FROM k.m AND g.fy IS NOT DISTINCT FROM k.ym
      AND bb.CategoryKey IS NOT DISTINCT FROM g.fk AND bb.YearMonth IS NOT DISTINCT FROM g.fy AND bb.Budget IS NOT DISTINCT FROM g.fb)
) AS v
FROM k
