-- VALUES('Date'[Quarter]) with the blank row of the one side (no sale on it: BLANK).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL)
SELECT q.Quarter, (SELECT sum(s.Quantity * s."Unit Cost") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Quarter = q.Quarter)
FROM q
