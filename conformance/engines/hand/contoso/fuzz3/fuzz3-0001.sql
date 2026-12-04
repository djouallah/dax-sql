-- No filter: a category's share is the whole over the whole; the average amount; cities (with Customer's blank row) times customers (with it).
SELECT (SELECT sum(Amount) FROM Sales) / (SELECT sum(Amount) FROM Sales),
       round((SELECT avg(Amount) FROM Sales), 2),
       ((SELECT count(DISTINCT City) FROM Customer) + 1) * ((SELECT count(DISTINCT Customer) FROM Customer) + 1)
