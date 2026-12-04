-- per calculation item (no measure referenced: every item the same) and color (with Product's blank
-- row): the targets of the brands the color's products hold (many to many on Brand; a blank brand
-- reaches the targets of blank brand)
WITH items(item) AS (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')),
pb AS (SELECT DISTINCT Color, Brand FROM Product UNION SELECT NULL, NULL),
g AS (
  SELECT c.Color, (SELECT SUM(t.Target) FROM Target t WHERE EXISTS (SELECT 1 FROM pb WHERE pb.Color IS NOT DISTINCT FROM c.Color AND pb.Brand IS NOT DISTINCT FROM t.Brand)) AS m0
  FROM (SELECT DISTINCT Color FROM pb) c
)
SELECT items.item, g.Color, g.m0 FROM items, g WHERE g.m0 IS NOT NULL
