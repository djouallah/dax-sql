-- No sale has Qty > 100: blank. A column's blank is not counted by APPROXIMATEDISTINCTCOUNT.
SELECT (SELECT CASE WHEN count(*) > 0 THEN approx_count_distinct(CustomerKey) END FROM Sales WHERE Qty > 100),
       (SELECT approx_count_distinct(ManagerKey) FROM Staff)
