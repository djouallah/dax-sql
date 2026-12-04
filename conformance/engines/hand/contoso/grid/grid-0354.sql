SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE Date < DATE '2024-02-20' AND ProductKey >= 4 GROUP BY ReturnQty
