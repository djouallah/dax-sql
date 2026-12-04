-- the targets of the one day DATESINPERIOD(2023-08-10, -1 DAY) keeps (a date of the Date table)
SELECT (SELECT SUM(t.Target) FROM Target t
        WHERE t."Date" IN (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2023-08-10' - INTERVAL 1 DAY AND "Date" <= DATE '2023-08-10')) AS m0
