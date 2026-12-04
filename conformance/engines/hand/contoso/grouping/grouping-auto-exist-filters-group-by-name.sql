-- Auto-exist: the two Product filters and the Name groups become the (Name, Color, CategoryKey)
-- combinations Product holds; removing Color keeps (Name, CategoryKey) of those combinations.
WITH k AS (SELECT DISTINCT Name, Color, CategoryKey FROM Product
           WHERE Color IN ('Black') AND CategoryKey IN (1, 2)),
f AS (SELECT p.Name, p.Color, p.CategoryKey, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
g AS (SELECT n.Name,
        (SELECT sum(Amount) FROM f WHERE EXISTS (SELECT 1 FROM k WHERE k.Name = n.Name AND k.Name = f.Name AND k.Color = f.Color AND k.CategoryKey = f.CategoryKey)) AS s,
        (SELECT sum(Amount) FROM f WHERE EXISTS (SELECT 1 FROM k WHERE k.Name = n.Name AND k.Name = f.Name AND k.CategoryKey = f.CategoryKey)) AS nocolor
      FROM (SELECT DISTINCT Name FROM k) n)
SELECT Name, s, nocolor FROM g WHERE s IS NOT NULL OR nocolor IS NOT NULL
