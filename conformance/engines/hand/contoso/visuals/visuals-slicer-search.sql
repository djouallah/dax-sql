-- Customers whose name contains "o", any case.
SELECT Customer FROM Customer WHERE strpos(lower(Customer), 'o') >= 1 ORDER BY Customer
