-- by Quarter Name, by Day Name: their text order
SELECT d."Quarter Name", SUM(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s."Date"
GROUP BY d."Quarter Name" ORDER BY lower(d."Quarter Name") DESC;
SELECT d."Day Name", SUM(s.Amount), SUM(s.Quantity) FROM Sales s JOIN "Date" d ON d."Date" = s."Date"
GROUP BY d."Day Name" ORDER BY lower(d."Day Name")
