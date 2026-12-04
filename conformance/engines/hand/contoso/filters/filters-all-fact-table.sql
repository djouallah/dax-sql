-- Per color (with Product's blank row), the sales of everything.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT c.Color, (SELECT sum(Amount) FROM Sales) FROM colors c
