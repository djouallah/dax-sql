-- Per color of ALL (blank row included): the products in categories 1 and 2 of any color.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT c.Color, (SELECT count(*) FROM Product WHERE CategoryKey IN (1, 2)) FROM colors c
