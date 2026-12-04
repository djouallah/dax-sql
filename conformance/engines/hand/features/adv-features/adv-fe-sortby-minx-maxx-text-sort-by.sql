-- MIN/MAX of text columns by the text (blanks skipped); MINA of Color Order skips the blank
SELECT
  (SELECT "Month Name" FROM "Date" ORDER BY lower("Month Name") LIMIT 1),
  (SELECT "Month Name" FROM "Date" ORDER BY lower("Month Name") DESC LIMIT 1),
  (SELECT "Day Name" FROM "Date" ORDER BY lower("Day Name") LIMIT 1),
  (SELECT "Quarter Name" FROM "Date" ORDER BY lower("Quarter Name") DESC LIMIT 1),
  (SELECT Color FROM Product WHERE Color IS NOT NULL ORDER BY lower(Color) LIMIT 1),
  (SELECT min("Color Order") FROM Product)
