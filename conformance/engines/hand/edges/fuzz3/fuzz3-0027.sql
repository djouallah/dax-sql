-- SUMMARIZECOLUMNS('Adjust'[Adjust], DISTINCTCOUNT('Date'[Month])): no measure, the items change
-- nothing; the Date blank row's blank month does not count
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust))
SELECT items.Adjust, (SELECT COUNT(DISTINCT Month) FROM "Date") AS m0 FROM items
