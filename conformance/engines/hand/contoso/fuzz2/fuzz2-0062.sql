-- Orders with every product filter lifted, and the customers.
SELECT abs((SELECT count(*) FROM Sales)), (SELECT count(*) FROM Customer)
