-- Colors with Product's blank row. plus1 (+ 1) applies to Color Sum only: not to [Sales Amount] per color,
-- nor to CALCULATE(SUM(...)).
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     pc AS (SELECT c.Color, (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IS NOT DISTINCT FROM c.Color) AS v FROM colors c)
SELECT (SELECT sum(v) FROM pc),
       (SELECT sum(v) + 1 FROM pc),
       (SELECT sum(v) + 1 FROM pc),
       (SELECT sum(Amount) + 1 FROM Sales)
