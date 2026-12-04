-- Quarter 4 of year -1: no date of the calendar, so no year to group by and every measure blank.
WITH y AS (SELECT DISTINCT Year FROM "Date" WHERE Year IN (-1) AND Quarter IN (4)),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
sf AS (SELECT s.*, c.City, d.Year, d.Quarter FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
       JOIN "Date" d ON d."Date" = s.ShipDate WHERE d.Year IN (-1) AND d.Quarter IN (4)),
r AS (SELECT y.Year, ci.City,
             (SELECT sum(Amount) FROM sf WHERE sf.City = ci.City AND sf.Year = y.Year) / (SELECT count(*) FROM Customer) AS m0
      FROM y, ci)
SELECT Year, City, m0, NULL, NULL FROM r WHERE m0 IS NOT NULL
