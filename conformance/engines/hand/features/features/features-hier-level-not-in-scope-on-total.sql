-- no level of the Product Hierarchy in scope: Level is Total and Share of Parent 1, with no
-- grouping and per country (every Store row, the blank row too: the measures are never blank)
SELECT 'none' AS grp, 'Total' AS l, 1 AS s
UNION ALL
SELECT DISTINCT Country, 'Total', 1 FROM (SELECT Country FROM Store UNION ALL SELECT NULL)
ORDER BY grp IS NOT NULL, lower(grp)
