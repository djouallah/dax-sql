-- LOOKUPVALUE ignores the color: every color, and Product's blank row (one side of relationships), gets the Cap's price.
WITH cap AS (SELECT Price FROM Product WHERE Name = 'Cap'),
c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL)
SELECT c.Color, cap.Price, cap.Price FROM c, cap
