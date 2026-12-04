SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE Date = DATE '2023-02-15' OR ProductKey IN (2, 2) GROUP BY ReturnQty
