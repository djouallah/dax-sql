-- No context transition between the iterators: VALUES(Product[Color]) is every color (with the
-- blank row) under each category (with its blank row). ALLSELECTED() gives the total; ALLSELECTED
-- of the color keeps the transitioned category.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     sp AS (SELECT p.Color, c.Category, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey)),
     t AS (SELECT sum(Amount) AS v FROM sp)
SELECT (SELECT sum(t.v) FROM cats, colors, t),
       (SELECT sum((SELECT sum(Amount) FROM sp WHERE sp.Category IS NOT DISTINCT FROM c.Category)) FROM cats c, colors),
       (SELECT sum(t.v) FROM colors, t)
