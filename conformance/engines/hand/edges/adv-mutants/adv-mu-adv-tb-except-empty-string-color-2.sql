-- colors of Product (and its blank row) equal to one of the list's, ignoring case (accents count)
SELECT DISTINCT p.Color
FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) p
JOIN (VALUES (''), ('black'), ('SILVER'), ('céladon'), ('Celadon')) AS l(c) ON lower(p.Color) = lower(l.c)
ORDER BY p.Color NULLS FIRST
