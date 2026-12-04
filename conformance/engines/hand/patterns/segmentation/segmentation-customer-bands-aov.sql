-- Per year and band: customers whose average order value that year (sales / distinct orders) falls in the band.
WITH cs AS (SELECT d.Year, s.CustomerKey, sum(s.Quantity * s."Net Price") / count(DISTINCT s."Order Number") AS v
            FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL)
SELECT cs.Year, g.Segment, count(*)
FROM cs JOIN Segments g ON cs.v >= g."Min Sales" AND cs.v < g."Max Sales"
GROUP BY ALL ORDER BY cs.Year, g.Segment
