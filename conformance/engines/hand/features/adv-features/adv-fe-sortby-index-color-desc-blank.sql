-- INDEX over the colors (Product's blank row and Lock's blank color one blank): by the text, by
-- Color Order, and with no ORDERBY the text ascending (a blank first)
WITH c AS (SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL)),
co AS (SELECT DISTINCT Color, "Color Order" AS o FROM (SELECT Color, "Color Order" FROM Product UNION ALL SELECT NULL, NULL))
SELECT
  (SELECT Color FROM c ORDER BY Color IS NULL, lower(Color) DESC LIMIT 1),
  (SELECT Color FROM c ORDER BY Color IS NULL DESC, lower(Color) ASC LIMIT 1),
  (SELECT Color FROM co ORDER BY coalesce(o, 0) DESC, lower(coalesce(Color, '')) DESC LIMIT 1),
  (SELECT Color FROM c ORDER BY Color IS NOT NULL, lower(Color) LIMIT 1 OFFSET 1)
