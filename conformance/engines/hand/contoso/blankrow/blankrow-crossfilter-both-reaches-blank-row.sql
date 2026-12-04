-- Per product name, the customers its sales reach (both directions): COUNTROWS(Customer) counts
-- matched customers; VALUES(CustomerKey) adds the blank row when an unmatched sale is kept.
WITH f AS (SELECT p.Name, s.CustomerKey, c.CustomerKey AS ck, c.Customer
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
g AS (SELECT Name,
             count(DISTINCT ck) AS rows_,
             count(DISTINCT ck) + max(CASE WHEN ck IS NULL THEN 1 ELSE 0 END) AS keys_,
             count(DISTINCT Customer) AS names_
      FROM f GROUP BY Name),
l AS (SELECT Name, string_agg(coalesce(Customer, ''), ',' ORDER BY lower(coalesce(Customer, '')), coalesce(Customer, '')) AS list_
      FROM (SELECT DISTINCT Name, Customer FROM f) GROUP BY Name)
SELECT g.Name, nullif(g.rows_, 0), nullif(g.keys_, 0), nullif(g.names_, 0), l.list_
FROM g JOIN l ON l.Name IS NOT DISTINCT FROM g.Name
