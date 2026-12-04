-- Customers by their all-time sales band (Segments, no relationship): per band the customers whose
-- sales fall in [Min, Max) and their sales; at the total every band is selected, so any band matches.
WITH cs AS (SELECT CustomerKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
g AS (
  SELECT g.Segment, g.t,
    (SELECT nullif(count(*), 0) FROM cs WHERE EXISTS (SELECT 1 FROM Segments x
        WHERE (g.t OR x.Segment = g.Segment) AND cs.s >= x."Min Sales" AND cs.s < x."Max Sales")) AS n,
    (SELECT sum(cs.s) FROM cs WHERE EXISTS (SELECT 1 FROM Segments x
        WHERE (g.t OR x.Segment = g.Segment) AND cs.s >= x."Min Sales" AND cs.s < x."Max Sales")) AS amt
  FROM (SELECT Segment, false AS t FROM Segments UNION ALL SELECT NULL, true) g)
SELECT Segment, t, n, amt FROM g WHERE n IS NOT NULL OR amt IS NOT NULL
ORDER BY t, Segment COLLATE en_us
