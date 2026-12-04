-- By customer: L3 = share of all sales; L4 = sum over colors of the share of the color's sales;
-- L5 = best year's L4; L6 = L5 - L3 when L5 > 0.3, else L3.
WITH f AS (SELECT s.Amount, c.Customer, p.Color, d.Year FROM Sales s
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN "Date" d ON d.Date = s.OrderDate),
l3 AS (SELECT Customer, sum(Amount) / (SELECT sum(Amount) FROM f) AS v FROM f GROUP BY Customer),
cc AS (SELECT Customer, Color, sum(Amount) AS v FROM f GROUP BY ALL),
l4 AS (SELECT cc.Customer, sum(cc.v / (SELECT sum(Amount) FROM f WHERE f.Color = cc.Color)) AS v FROM cc GROUP BY cc.Customer),
ccy AS (SELECT Customer, Color, Year, sum(Amount) AS v FROM f GROUP BY ALL),
l4y AS (SELECT Customer, Year, sum(v / (SELECT sum(Amount) FROM f WHERE f.Color = ccy.Color AND f.Year = ccy.Year)) AS v FROM ccy GROUP BY ALL),
l5 AS (SELECT Customer, max(v) AS v FROM l4y GROUP BY Customer)
SELECT l3.Customer, l3.v, l4.v, l5.v, CASE WHEN l5.v > 0.3 THEN l5.v - l3.v ELSE l3.v END
FROM l3 JOIN l4 USING (Customer) JOIN l5 USING (Customer) ORDER BY Customer
