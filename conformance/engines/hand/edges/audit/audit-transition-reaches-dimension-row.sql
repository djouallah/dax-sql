-- Context transition on a Sales row filters its expanded table: its product and its customer, one row
-- each; a key matching no row (or blank) reaches the blank row, which COUNTROWS does not count.
SELECT (SELECT count(*) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
       (SELECT count(*) FROM Sales),
       (SELECT count(*) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey)
