-- VALUES(Product[Color]): the colors and the blank row (Product is on the one side of Sales).
SELECT count(*) FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
