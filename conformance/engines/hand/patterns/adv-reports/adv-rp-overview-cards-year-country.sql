-- Year 2024, Country France or Germany: sales, margin %, orders, customers, average order value.
SELECT sum(s.Quantity * s."Net Price"),
  (sum(s.Quantity * s."Net Price") - sum(s.Quantity * s."Unit Cost")) / sum(s.Quantity * s."Net Price"),
  count(DISTINCT s."Order Number"), count(DISTINCT s.CustomerKey),
  sum(s.Quantity * s."Net Price") / count(DISTINCT s."Order Number")
FROM Sales s JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date"
WHERE d.Year = 2024 AND c.Country IN ('France', 'Germany')
