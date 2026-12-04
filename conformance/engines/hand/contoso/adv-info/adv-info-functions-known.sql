-- the long-standing DAX functions among the query's list (NOSUCHFUNCTION is no function).
SELECT f FROM (VALUES ('SUM'), ('SUMX'), ('CALCULATE'), ('SUMMARIZECOLUMNS')) v(f) ORDER BY f
