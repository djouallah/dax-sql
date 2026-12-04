SELECT CASE WHEN (SELECT max(ReturnQty) FROM Returns) > 1000 THEN (SELECT sum(Amount) FROM Sales) ELSE (SELECT sum(Qty) FROM Sales) END
