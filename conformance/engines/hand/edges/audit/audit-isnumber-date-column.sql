-- ISNUMBER of a date column is true (no rows kept: COUNTROWS of nothing is blank); MINA/MAXA of a
-- logical column count TRUE as 1 and FALSE as 0.
SELECT (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE count(*) END FROM "Date" WHERE false),
       CAST(min(CAST(Promo AS INTEGER)) AS VARCHAR),
       CAST(max(CAST(Promo AS INTEGER)) AS VARCHAR)
FROM Sales
