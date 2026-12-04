SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE ProductKey IS NOT NULL GROUP BY ReturnQty
