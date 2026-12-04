-- The defined table's rows (products priced 60 or more); as a filter it filters nothing.
SELECT (SELECT count(*) FROM (SELECT DISTINCT Name, Price FROM Product WHERE Price >= 60)),
       (SELECT sum(Amount) FROM Sales)
