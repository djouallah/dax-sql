-- 0: the relationship off, Sales unfiltered by color; 1: Customer's filter does not reach Product;
-- 2: Product filtered by the Paris customers' sales.
SELECT (SELECT count(*) FROM Sales),
       (SELECT count(*) FROM Product),
       (SELECT count(*) FROM Product p WHERE EXISTS (SELECT 1 FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
                                                     WHERE s.ProductKey = p.ProductKey AND c.City = 'Paris'))
