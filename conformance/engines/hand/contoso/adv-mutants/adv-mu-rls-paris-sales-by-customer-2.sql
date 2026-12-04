-- Roles Paris and RedOnly: a row of a table shows if either role lets it through; Sales rows of
-- Paris customers or of red products.
WITH vs AS (SELECT s.*, c.Customer, p.Color FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
            WHERE c.City = 'Paris' OR p.Color = 'Red')
SELECT Customer, Color, sum(Amount), sum(Qty) FROM vs GROUP BY ALL ORDER BY Customer, Color
