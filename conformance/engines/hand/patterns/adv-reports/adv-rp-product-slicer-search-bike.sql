-- Black and Silver products whose name holds "bike" (any case).

SELECT DISTINCT Product FROM Product WHERE Color IN ('Black', 'Silver') AND lower(Product) LIKE '%bike%' ORDER BY Product
