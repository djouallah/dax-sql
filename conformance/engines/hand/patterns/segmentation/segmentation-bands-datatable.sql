-- Bands from the query's DATATABLE: per band, customers (with Customer's blank row) whose 2024 sales fall in it, and their sales.
WITH b(Band, Lo, Hi) AS (VALUES ('Under 5k', 0.0, 5000.0), ('5k to 15k', 5000.0, 15000.0),
                                ('15k to 40k', 15000.0, 40000.0), ('40k and more', 40000.0, 1000000000.0)),
pc AS (SELECT c.Customer,
              (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
                 JOIN Customer c2 ON c2.CustomerKey = s.CustomerKey WHERE c2.Customer = c.Customer AND d.Year = 2024) AS s
       FROM (SELECT DISTINCT Customer FROM Customer) c)
SELECT b.Band, b.Lo, b.Hi,
       (SELECT nullif(count(*), 0) FROM pc WHERE pc.s >= b.Lo AND pc.s < b.Hi),
       (SELECT sum(pc.s) FROM pc WHERE coalesce(pc.s, 0) >= b.Lo AND coalesce(pc.s, 0) < b.Hi)
FROM b
