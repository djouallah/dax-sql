SELECT (SELECT sum(Amount) FROM Sales), (SELECT max(ReturnQty) FROM Returns), (SELECT min(Amount) FROM Sales)
