-- Customers 0 to 12: the name with its second "0" replaced, and with every "0" replaced.
SELECT Customer,
  regexp_replace(Customer, '^([^0]*0[^0]*)0', '\1#'),
  replace(Customer, '0', '#')
FROM Customer
WHERE CustomerKey <= 12
