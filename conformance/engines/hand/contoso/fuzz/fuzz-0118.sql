-- Per quarter (with the blank row): the colors' distinct count; Date
-- does not reach Product. All tie for the top 4.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL)
SELECT q.Quarter, (SELECT count(DISTINCT Color) FROM Product) AS m0 FROM q
