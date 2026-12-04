-- By city (with Customer's blank row): sales of products priced 800 or more, of the others, and the
-- number of tiers among products sold there.
WITH f AS (SELECT s.Amount, c.City, CASE WHEN p.Price >= 800 THEN 'Bike' ELSE 'Other' END AS tier FROM Sales s
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
r AS (SELECT ci.City,
        (SELECT sum(Amount) FROM f WHERE f.City IS NOT DISTINCT FROM ci.City AND tier = 'Bike') AS bike,
        (SELECT sum(Amount) FROM f WHERE f.City IS NOT DISTINCT FROM ci.City AND tier = 'Other') AS other,
        (SELECT nullif(count(DISTINCT tier), 0) FROM f WHERE f.City IS NOT DISTINCT FROM ci.City) AS tiers FROM cities ci)
SELECT * FROM r WHERE bike IS NOT NULL OR other IS NOT NULL OR tiers IS NOT NULL ORDER BY City NULLS FIRST
