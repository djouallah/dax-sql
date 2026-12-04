-- Per month of 2023 (with the blank row): the larger of the customers Alice and Erin (Date does not
-- reach Customer) and the products' count; all tie, so all are the top 1.
WITH m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
     v AS (SELECT greatest((SELECT count(*) FROM Customer WHERE Customer IN ('Alice', 'Erin')),
                           (SELECT count(*) FROM Product)) AS m0)
SELECT m.Month, v.m0 FROM m, v
