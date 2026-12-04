-- HASONEVALUE(Customer[City]) is false (no filter on Customer): DIVIDE(BLANK, ...) is BLANK.
SELECT DISTINCT d."Day Name", d.Year, NULL::DOUBLE
FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"
