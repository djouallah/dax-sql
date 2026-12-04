-- blank compares as 0 in the range filters (no blanks in these columns)
SELECT "Line Number", SUM(Quantity * "Unit Price") AS v FROM Sales
WHERE "Unit Price" BETWEEN 0 AND 89.5 AND "Order Number" BETWEEN 1 AND 35
GROUP BY "Line Number"
