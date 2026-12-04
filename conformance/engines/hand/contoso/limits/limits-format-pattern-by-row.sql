-- FORMAT with "0." and ProductKey zeros: the price with that many decimals
SELECT Name, printf('%.' || ProductKey || 'f', Price)
FROM Product
ORDER BY Name
