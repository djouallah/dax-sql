-- SUMMARIZECOLUMNS(Adjust[Adjust], DISTINCTCOUNT(Weekend) * CALCULATE(MIN(Target), Store =
-- "Amsterdam Centraal")): no measure, so the items change nothing.
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust)),
m AS (SELECT (SELECT count(DISTINCT Weekend) FROM "Date")
  * (SELECT min(t.Target) FROM Target t JOIN Store st ON st.StoreKey = t.StoreKey WHERE st.Store = 'Amsterdam Centraal') AS m0)
SELECT items.Adjust, m.m0 FROM items, m WHERE m.m0 IS NOT NULL
