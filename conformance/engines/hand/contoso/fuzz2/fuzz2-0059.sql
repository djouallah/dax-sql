-- Each city (with the blank row): its sales over its sales with every product filter but category
-- lifted (the city stays), and the smallest quantity of all sales (no context transition).
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
cs AS (SELECT cu.City, sum(s.Amount) AS v FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey GROUP BY cu.City)
SELECT c.City, CASE WHEN cs.v <> 0 THEN cs.v / cs.v END, (SELECT min(Qty) FROM Sales)
FROM c LEFT JOIN cs ON cs.City = c.City
