WITH g AS (
  SELECT b.CategoryKey AS fk, b.YearMonth AS fy, b.Budget AS fb
  FROM Budget AS b LEFT JOIN "Date" AS d ON b.YearMonth = d.YearMonth
)
SELECT (
  SELECT SUM(bb.Budget) FROM Budget AS bb
  WHERE EXISTS (SELECT 1 FROM g
    WHERE NOT (g.fk IS NULL AND g.fy IS NULL AND g.fb IS NULL)
      AND bb.CategoryKey IS NOT DISTINCT FROM g.fk AND bb.YearMonth IS NOT DISTINCT FROM g.fy AND bb.Budget IS NOT DISTINCT FROM g.fb)
) AS v
