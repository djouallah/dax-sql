-- YTD of 2024 (DATESYTD to the last date of 2024), plus one.
WITH sel AS (SELECT Date FROM "Date" WHERE Year = 2024),
     ytd AS (SELECT Date FROM "Date" WHERE Date BETWEEN make_date(year((SELECT max(Date) FROM sel)), 1, 1) AND (SELECT max(Date) FROM sel))
SELECT coalesce((SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM ytd)), 0) + 1
