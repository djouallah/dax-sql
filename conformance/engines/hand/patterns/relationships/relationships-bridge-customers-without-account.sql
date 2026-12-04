-- By country: all sales, and the sales of customers with no row in the bridge.
SELECT cu.Country, SUM(s.Quantity * s."Net Price"),
       SUM(s.Quantity * s."Net Price") FILTER (
         WHERE NOT EXISTS (SELECT 1 FROM AccountCustomer ac WHERE ac.CustomerKey = s.CustomerKey))
FROM Sales s LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
GROUP BY cu.Country
