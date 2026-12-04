-- Quarters of 2024 that hold February or March, by band: customers banded by their Feb-Mar 2024 sales,
-- then by their sales in the whole quarter of 2024 (month filter removed), and the quarter's sales.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" WHERE Year = 2024 AND "Month Name" IN ('February', 'March')),
cs AS (SELECT q.Quarter, s.CustomerKey,
              sum(CASE WHEN d."Month Name" IN ('February', 'March') THEN s.Quantity * s."Net Price" END) AS fm,
              sum(s.Quantity * s."Net Price") AS qs
       FROM q JOIN "Date" d ON d.Year = 2024 AND d.Quarter = q.Quarter JOIN Sales s ON s."Order Date" = d.Date GROUP BY ALL),
r AS (SELECT q.Quarter, g.Segment,
             (SELECT nullif(count(*), 0) FROM cs WHERE cs.Quarter = q.Quarter AND cs.fm >= g."Min Sales" AND cs.fm < g."Max Sales") AS a,
             (SELECT nullif(count(*), 0) FROM cs WHERE cs.Quarter = q.Quarter AND cs.qs >= g."Min Sales" AND cs.qs < g."Max Sales") AS b,
             (SELECT sum(qs) FROM cs WHERE cs.Quarter = q.Quarter) AS c
      FROM q, Segments g)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL ORDER BY Quarter, Segment
