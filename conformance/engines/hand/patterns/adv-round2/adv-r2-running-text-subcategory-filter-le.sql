-- Per subcategory (and the blank row Subcategory has as the one side of Product's relationship):
-- sales, sales of the subcategories named up to it, and its dense rank by name (blank first).
WITH n AS (SELECT Subcategory FROM Subcategory UNION SELECT NULL),
a AS (SELECT sc.Subcategory, sum(s.Quantity * s."Net Price") AS amt
      FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) GROUP BY ALL),
g AS (SELECT n.Subcategory, a.amt FROM n LEFT JOIN a USING (Subcategory)),
r AS (SELECT g.Subcategory, g.amt,
  (SELECT sum(b.amt) FROM g b WHERE coalesce(b.Subcategory, '') <= coalesce(g.Subcategory, '')) AS cum,
  dense_rank() OVER (ORDER BY coalesce(g.Subcategory, '')) AS pos FROM g)
SELECT * FROM r WHERE amt IS NOT NULL OR cum IS NOT NULL OR pos IS NOT NULL ORDER BY Subcategory NULLS FIRST
