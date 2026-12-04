-- Sales of 2025-01-02 without the hidden Cost column
SELECT "Date", ProductKey, StoreKey, Quantity, Amount FROM Sales WHERE "Date" = DATE '2025-01-02' ORDER BY ProductKey
