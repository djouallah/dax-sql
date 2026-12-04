-- Sales with a unit price other than 22.5, per customer segment (unmatched keys under the blank row)
SELECT c.Segment, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s LEFT JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE s."Unit Price" <> 22.5
GROUP BY c.Segment
