-- Sales of the countries France and Germany, matched without regard to case.
SELECT c.Country, sum(s.Quantity * s."Net Price")
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE lower(c.Country) IN ('france', 'germany')
GROUP BY c.Country
