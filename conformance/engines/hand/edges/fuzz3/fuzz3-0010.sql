-- ADDCOLUMNS(CROSSJOIN(VALUES('Date'[Month]), VALUES('Customer'[City])), IF(ISINSCOPE(Store),
-- ..., COUNTROWS('Store'))): not in scope; COUNTROWS('Store') with no context transition: every
-- Store row and its blank row
WITH mo AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL)
SELECT mo.Month, ci.City, (SELECT COUNT(*) FROM Store) AS m0 FROM mo CROSS JOIN ci
