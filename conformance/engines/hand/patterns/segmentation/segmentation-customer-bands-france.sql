-- Role France: per band, French customers whose all-time sales fall in the band, and their sales.
WITH cs AS (SELECT s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Country = 'France' GROUP BY ALL)
SELECT g.Segment, count(*), sum(cs.s)
FROM cs JOIN Segments g ON cs.s >= g."Min Sales" AND cs.s < g."Max Sales"
GROUP BY ALL
