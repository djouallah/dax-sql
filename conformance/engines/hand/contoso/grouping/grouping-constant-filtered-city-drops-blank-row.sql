-- Customers of the filtered city (the blank row's city is blank, not Paris), each with 1.
SELECT DISTINCT Customer, 1 AS one FROM Customer WHERE City IN ('Paris')
