-- Access Lookup: the Access rows of 'everyone' only, and the stores of their countries
WITH ac AS (SELECT * FROM Access WHERE UPN = 'everyone'),
st AS (SELECT * FROM Store WHERE Country IN (SELECT Country FROM ac))
SELECT (SELECT string_agg(UPN, ',' ORDER BY lower(UPN)) FROM (SELECT DISTINCT UPN FROM ac)) AS upns,
  (SELECT COUNT(*) FROM ac) AS all_rows,
  (SELECT string_agg(Country, ',') FROM (SELECT DISTINCT Country FROM st)) AS countries,
  (SELECT COUNT(*) FROM st) AS all_stores
