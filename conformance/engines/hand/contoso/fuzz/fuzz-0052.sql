-- Per month and quarter that exist together (with the Date blank row) and category (with its blank
-- row): the category's distinct prices (the dates do not reach Product), 0 when none.
WITH mq AS (SELECT DISTINCT "Month", Quarter FROM "Date" UNION ALL SELECT NULL, NULL),
     cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL)
SELECT mq."Month", c.Category, mq.Quarter,
  coalesce(abs((SELECT NULLIF(count(DISTINCT p.Price), 0) FROM Product p WHERE p.CategoryKey = c.CategoryKey)), 0)
FROM mq, cats c
