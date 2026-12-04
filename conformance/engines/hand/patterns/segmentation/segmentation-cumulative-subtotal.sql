-- 2023 by quarter plus a total row: sales, and sales up to the last date in context (ALLSELECTED clears the year).
WITH q AS (SELECT Quarter, false AS t, max(Date) AS last FROM "Date" WHERE Year = 2023 GROUP BY ALL
           UNION ALL SELECT NULL, true, max(Date) FROM "Date" WHERE Year = 2023),
r AS (
  SELECT q.Quarter, q.t,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
           WHERE d.Year = 2023 AND (q.t OR d.Quarter = q.Quarter)) AS sales,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
           WHERE d.Date <= q.last) AS cum
  FROM q)
SELECT * FROM r WHERE sales IS NOT NULL OR cum IS NOT NULL ORDER BY t, Quarter
