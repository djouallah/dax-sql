-- Countries with the 3 highest counts of buying customers, every country tied at the cut kept.
WITH t AS (
  SELECT c.Country, count(DISTINCT s.CustomerKey) AS n
  FROM Customer c LEFT JOIN Sales s ON s.CustomerKey = c.CustomerKey GROUP BY c.Country),
r AS (SELECT Country, rank() OVER (ORDER BY n DESC) AS rk FROM t)
SELECT Country FROM r WHERE rk <= 3 ORDER BY Country COLLATE en_us
