SELECT ReturnQty, ProductKey, sum(ReturnQty) FROM Returns GROUP BY ReturnQty, ProductKey
