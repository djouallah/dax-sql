-- The query's [Sales Amount] (SUM(Sales[Qty])) is used where the query names it; the model measures
-- keep the model's [Sales Amount] (SUM(Sales[Amount])).
WITH s AS (SELECT s.Qty, s.Amount, p.Color, c.Customer FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey)),
best AS (SELECT sum(Amount) AS a FROM s GROUP BY Customer)
SELECT (SELECT sum(Qty) FROM Sales), (SELECT sum(Amount) FROM Sales), (SELECT sum(Amount) FROM s WHERE Color = 'Red'), (SELECT max(a) FROM best)
