SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE ProductKey IN (2, 3) GROUP BY ReturnQty
