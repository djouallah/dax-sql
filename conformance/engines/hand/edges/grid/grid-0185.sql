-- IN compares strictly (==): a blank segment is not ""
SELECT c.Segment, COUNT(DISTINCT s.CustomerKey) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE c.Segment = ''
GROUP BY c.Segment
