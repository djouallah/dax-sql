SELECT sum(s.Qty), sum(s.Qty) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IN ('Red', 'Black')
