-- Per Region (Paris/Other by City, blank for Customer's blank row: unmatched sales), its sales and all sales.
WITH regions AS (SELECT DISTINCT CASE WHEN City = 'Paris' THEN 'Paris' ELSE 'Other' END AS Region FROM Customer UNION SELECT NULL),
     s AS (SELECT CASE WHEN c.CustomerKey IS NULL THEN NULL WHEN c.City = 'Paris' THEN 'Paris' ELSE 'Other' END AS Region, sum(s.Amount) AS amt
           FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY 1),
     t AS (SELECT sum(Amount) AS amt FROM Sales)
SELECT r.Region, s.amt, t.amt FROM regions r LEFT JOIN s ON s.Region IS NOT DISTINCT FROM r.Region, t
WHERE s.amt IS NOT NULL OR t.amt IS NOT NULL
