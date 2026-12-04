-- Low and Medium: LOOKUPVALUE reads the whole table whatever the filters; under CALCULATE(Segment =
-- "Low") the row's Segment Order filter stays, so on Medium nothing is visible: MAX is blank, + 1 = 1.
WITH cs AS (SELECT CustomerKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
r AS (SELECT * FROM Segments WHERE Segment IN ('Low', 'Medium'))
SELECT r.Segment, r."Segment Order", r."Min Sales",
  (SELECT "Min Sales" FROM Segments WHERE Segment = 'Top'),
  (SELECT Segment FROM Segments WHERE "Segment Order" = r."Segment Order" + 1),
  (SELECT Segment FROM Segments WHERE "Segment Order" = coalesce(
      (SELECT max("Segment Order") FROM Segments y WHERE y.Segment = 'Low' AND y."Segment Order" = r."Segment Order"), 0) + 1),
  (SELECT "Unit Price" FROM Product WHERE Product = 'Unsold Widget'),
  (SELECT nullif(count(*), 0) FROM cs WHERE cs.s >= r."Min Sales" AND cs.s < r."Max Sales")
FROM r ORDER BY r."Segment Order"
