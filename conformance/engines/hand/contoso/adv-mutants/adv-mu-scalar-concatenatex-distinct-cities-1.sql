-- Cities (with Customer's blank row, an empty text) by their sales descending (blank lowest), then by city.
WITH k AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
v AS (SELECT k.City, (SELECT sum(s.Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City IS NOT DISTINCT FROM k.City) AS amt FROM k)
SELECT string_agg(coalesce(City, ''), ', ' ORDER BY coalesce(amt, 0) DESC, coalesce(City, '') ASC) FROM v
