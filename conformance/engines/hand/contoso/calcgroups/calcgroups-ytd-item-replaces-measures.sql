-- March 2024: YTD of Sales Amount and Quantity; the plain SUM(Sales[Amount]) is not transformed.
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024 AND Month = 3),
     ytd AS (SELECT Date FROM "Date" WHERE Date BETWEEN make_date(year((SELECT max(Date) FROM sel)), 1, 1) AND (SELECT max(Date) FROM sel))
SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)),
       (SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)),
       (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM sel))
