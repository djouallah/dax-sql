-- Name in (Jersey, Cap): red within those names, whether the red filter replaces or intersects.
WITH f AS (SELECT s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name IN ('Jersey', 'Cap') AND p.Color = 'Red')
SELECT (SELECT sum(Amount) FROM f), (SELECT sum(Amount) FROM f), (SELECT sum(Amount) FROM f)
