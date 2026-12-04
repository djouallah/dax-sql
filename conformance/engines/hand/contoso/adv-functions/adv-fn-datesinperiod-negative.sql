-- DATESINPERIOD: back from the date to the day after EDATE(date, n); forwards to the day before.
WITH bk AS (SELECT Date FROM "Date" WHERE Date > DATE '2024-03-31' - INTERVAL 1 MONTH AND Date <= DATE '2024-03-31'),
     fw AS (SELECT Date FROM "Date" WHERE Date >= DATE '2024-01-31' AND Date < DATE '2024-01-31' + INTERVAL 1 MONTH),
     yr AS (SELECT Date FROM "Date" WHERE Date > DATE '2024-02-29' - INTERVAL 1 YEAR AND Date <= DATE '2024-02-29')
SELECT (SELECT count(*) FROM bk), (SELECT count(*) FROM fw),
       (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM yr)),
       (SELECT min(Date) FROM yr)
