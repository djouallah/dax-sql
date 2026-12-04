-- Sales Amount and Lines by Year for the stores named "Sydney Harbour" or "Tōkyō Ginza" (names
-- compared as DAX compares text: case-insensitive; the stored name's trailing space makes it another name)
SELECT d.Year, SUM(s.Quantity * s."Unit Price"), COUNT(*)
FROM Sales AS s
JOIN Store AS st ON st.StoreKey = s.StoreKey
JOIN "Date" AS d ON d."Date" = s."Order Date"
WHERE lower(st.Store) IN (lower('Sydney Harbour'), lower('Tōkyō Ginza'))
GROUP BY d.Year
ORDER BY d.Year
