-- PY item: per year and band, customers whose sales in the previous year fall in the band, and their sales.
WITH cs AS (SELECT d.Year + 1 AS Year, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL)
SELECT cs.Year, g.Segment, count(*), sum(cs.s)
FROM cs JOIN Segments g ON cs.s >= g."Min Sales" AND cs.s < g."Max Sales"
WHERE cs.Year IN (SELECT Year FROM "Date")
GROUP BY ALL ORDER BY cs.Year, g.Segment
