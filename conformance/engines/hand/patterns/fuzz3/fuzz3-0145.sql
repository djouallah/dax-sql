-- Quarter x Month (each with Date's blank row). GENERATE(VALUES(Currency), TOPN(1, VALUES(Color), x)):
-- x does not depend on the color, so every color ties and TOPN keeps them all: currencies (with the
-- blank row) times colors (with the blank row).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL)
SELECT q.Quarter, m.Month,
  abs(((SELECT count(DISTINCT Currency) FROM Currency) + 1) * ((SELECT count(DISTINCT Color) FROM Product) + 1)) AS m0
FROM q CROSS JOIN m
