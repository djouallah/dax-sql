-- Sales by color and category, the color replaced by its 0-based position in VALUES(Product[Color]) ordered descending.
WITH r AS (SELECT p.Color, c.Category, sum(s.Amount) AS s FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey) GROUP BY ALL),
v AS (SELECT Color FROM Product UNION SELECT NULL),
ix AS (SELECT Color, row_number() OVER (ORDER BY Color DESC NULLS LAST) - 1 AS ci FROM v)
SELECT r.Category, r.s, ix.ci FROM r JOIN ix USING (Color) ORDER BY ix.ci, r.Category
