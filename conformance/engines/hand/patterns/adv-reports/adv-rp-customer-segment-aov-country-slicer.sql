-- Country = Australia, per segment: customers whose average order value falls in it, products whose sales fall in it.
WITH s AS (SELECT s.* FROM Sales s JOIN Customer c USING (CustomerKey) WHERE c.Country = 'Australia'),
aov AS (SELECT CustomerKey, sum(Quantity * "Net Price") / count(DISTINCT "Order Number") AS v FROM s GROUP BY 1),
ps AS (SELECT ProductKey, sum(Quantity * "Net Price") AS v FROM s GROUP BY 1),
g AS (SELECT seg.Segment, seg."Segment Order" AS so,
        (SELECT nullif(count(*), 0) FROM aov WHERE v >= seg."Min Sales" AND v < seg."Max Sales") AS c1,
        (SELECT nullif(count(*), 0) FROM ps WHERE v >= seg."Min Sales" AND v < seg."Max Sales") AS c2
      FROM Segments seg)
SELECT Segment, so, c1, c2 FROM g WHERE c1 IS NOT NULL OR c2 IS NOT NULL ORDER BY so, Segment
