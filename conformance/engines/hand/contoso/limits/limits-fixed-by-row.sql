-- FIXED with the row's ProductKey as decimals (rounded half away from zero), no thousands separators
SELECT Name, printf('%.' || ProductKey || 'f', sign(Price) * floor(abs(Price) * 10 ** ProductKey + 0.5) / 10 ** ProductKey)
FROM Product
ORDER BY Name
