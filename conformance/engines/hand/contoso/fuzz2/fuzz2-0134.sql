-- Per (city, month) with the blank rows: over the month's days of quarters 3 and 4, the city's sales
-- (2 * quantity + customers) / quantity; rows with no value dropped.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
     months AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
     v AS (SELECT c.City, m.Month,
             (SELECT (2 * sum(s.Qty) + count(DISTINCT s.CustomerKey)) / NULLIF(sum(s.Qty), 0)
                FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate JOIN Customer cu USING (CustomerKey)
               WHERE d.Month = m.Month AND d.Quarter > 2 AND cu.City = c.City)::DOUBLE AS m0
           FROM cities c, months m)
SELECT * FROM v WHERE m0 IS NOT NULL
