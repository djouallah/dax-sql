-- ADDCOLUMNS(CROSSJOIN(VALUES(Date[Quarter]), VALUES(Customer[City])), [Share In Scope]): nothing
-- is in scope outside SUMMARIZECOLUMNS, so the measure's SWITCH ends on 1. VALUES of each has the
-- table's blank row (one side of a relationship).
WITH q AS (SELECT "Quarter" AS q FROM "Date" UNION SELECT NULL),
c AS (SELECT "City" AS city FROM Customer UNION SELECT NULL)
SELECT q.q, c.city, 1 AS m0 FROM q CROSS JOIN c
