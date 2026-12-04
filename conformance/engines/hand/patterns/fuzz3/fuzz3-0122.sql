-- Every country x day name (each with its blank row): the budget of the months holding a date of
-- that day name (Date filters Budget by YearMonth, many to many; the blank day name: no month).
-- Customer and Product do not reach Budget.
WITH co AS (SELECT Country FROM Customer UNION SELECT NULL),
     dn AS (SELECT "Day Name" AS dn FROM "Date" UNION SELECT NULL),
     b AS (SELECT dn.dn, (SELECT sum(Budget)::DOUBLE FROM Budget WHERE YearMonth IN
              (SELECT YearMonth FROM "Date" d WHERE d."Day Name" = dn.dn)) AS v FROM dn)
SELECT co.Country, b.dn, b.v FROM co CROSS JOIN b
