-- Year 2024, per segment of the customer's sales (and a total over all segments): customers and their sales.
WITH cs AS (SELECT s.CustomerKey, sum(s.Quantity * s."Net Price") AS v FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
            WHERE d.Year = 2024 GROUP BY 1),
rows_ AS (SELECT Segment, "Segment Order" AS so, false AS t FROM Segments UNION ALL SELECT NULL, NULL, true),
g AS (SELECT r.Segment, r.so, r.t,
        (SELECT nullif(count(*), 0) FROM cs WHERE EXISTS (SELECT 1 FROM Segments seg
           WHERE (r.t OR seg.Segment = r.Segment) AND cs.v >= seg."Min Sales" AND cs.v < seg."Max Sales")) AS c,
        (SELECT sum(v) FROM cs WHERE EXISTS (SELECT 1 FROM Segments seg
           WHERE (r.t OR seg.Segment = r.Segment) AND cs.v >= seg."Min Sales" AND cs.v < seg."Max Sales")) AS s
      FROM rows_ r)
SELECT Segment, so, t, c, s FROM g WHERE c IS NOT NULL OR s IS NOT NULL ORDER BY t DESC, so, Segment
