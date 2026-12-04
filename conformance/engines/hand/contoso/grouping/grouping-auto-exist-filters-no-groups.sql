-- Auto-exist: the two Product filters become the (Color, CategoryKey) pairs Product holds;
-- removing Color keeps the CategoryKeys of those pairs.
WITH k AS (SELECT DISTINCT Color, CategoryKey FROM Product
           WHERE Color IN ('Black') AND CategoryKey IN (1, 2)),
f AS (SELECT p.Color, p.CategoryKey, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
g AS (SELECT
        (SELECT sum(Amount) FROM f WHERE EXISTS (SELECT 1 FROM k WHERE k.Color = f.Color AND k.CategoryKey = f.CategoryKey)) AS s,
        (SELECT sum(Amount) FROM f WHERE f.CategoryKey IN (SELECT CategoryKey FROM k)) AS nocolor)
SELECT s, nocolor FROM g WHERE s IS NOT NULL OR nocolor IS NOT NULL
