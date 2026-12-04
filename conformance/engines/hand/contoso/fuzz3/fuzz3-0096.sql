-- Role Paris: sales of Paris's customers only.
SELECT abs(min(s.Amount)), sum(s.Amount) FROM Sales s JOIN Customer c USING (CustomerKey) WHERE c.City = 'Paris'
