-- Per year and band: customers active that year whose all-time sales fall in the band, and their sales that year.
WITH al AS (SELECT CustomerKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
cs AS (SELECT d.Year, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
       FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL)
SELECT cs.Year, g.Segment, count(*), sum(cs.s)
FROM cs JOIN al ON al.CustomerKey = cs.CustomerKey
JOIN Segments g ON al.s >= g."Min Sales" AND al.s < g."Max Sales"
GROUP BY ALL ORDER BY cs.Year, g.Segment
