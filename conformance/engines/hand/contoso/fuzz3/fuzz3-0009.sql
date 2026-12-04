-- Month and year of the third and fourth quarters: the customer count (no blank row; City has more than one
-- value, so the ship-date branch is blank); two for the union of a single year with itself.
WITH g AS (SELECT DISTINCT Month, Year FROM "Date" WHERE Quarter IN (4, 3))
SELECT g.Month, g.Year, round((SELECT count(*) FROM Customer), 1), 2 FROM g
