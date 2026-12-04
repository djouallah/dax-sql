-- No filter: red sales; the larger of the average price and the quantity; customers plus sales rows.
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red'),
       greatest((SELECT avg(Price) FROM Product), (SELECT sum(Qty) FROM Sales)),
       (SELECT count(*) FROM Customer) + (SELECT count(*) FROM Sales)
