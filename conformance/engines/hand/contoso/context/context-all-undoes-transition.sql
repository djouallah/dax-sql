-- Per color of VALUES(Product[Color]) (the blank row's included), the total of all sales.
SELECT (SELECT count(*) FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL))
     * (SELECT sum(Amount) FROM Sales)
