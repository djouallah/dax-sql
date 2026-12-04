-- Per (City, Customer) of Customer with its blank row: a column stays in scope unless CALCULATE replaces its own filter.
WITH g AS (SELECT DISTINCT City, Customer FROM Customer UNION SELECT NULL, NULL)
SELECT City, Customer, true, true, false, 2 FROM g
