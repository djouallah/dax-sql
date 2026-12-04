-- Direction 3 acts as the relationship's one way: Product filters Sales, Customer's filter does not reach Product.
SELECT (SELECT count(*) FROM Product),
       (SELECT count(*) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red')
