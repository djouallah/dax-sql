-- Each segment with the number of customers whose 2024 sales fall in its [Min, Max).
WITH cs AS (SELECT s.CustomerKey, sum(s.Quantity * s."Net Price") AS a FROM Sales s
            WHERE year(s."Order Date") = 2024 GROUP BY s.CustomerKey)
SELECT sg.Segment, sg."Min Sales", sg."Max Sales", sg."Segment Order",
  (SELECT NULLIF(count(*), 0) FROM cs WHERE cs.a >= sg."Min Sales" AND cs.a < sg."Max Sales")
FROM Segments sg ORDER BY sg."Segment Order"
