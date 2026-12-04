-- The customers' count once per color (with the blank row); all returns.
SELECT ((SELECT count(DISTINCT Color) FROM Product) + 1) * (SELECT count(*) FROM Customer) AS m0,
       (SELECT sum(ReturnQty) FROM Returns) AS m1
