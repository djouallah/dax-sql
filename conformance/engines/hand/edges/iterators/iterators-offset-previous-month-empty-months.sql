-- By 'Date'[YearMonth] (with Date's blank row, which sorts first): sales and targets of the month
-- and of the month before it among all months (OFFSET -1), and target minus previous target with
-- blank as 0 (blank when both are blank); cells with every value blank dropped.
WITH m AS (SELECT DISTINCT YearMonth FROM "Date" UNION SELECT NULL),
v AS (
  SELECT m.YearMonth,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date"
       WHERE d.YearMonth IS NOT DISTINCT FROM m.YearMonth) AS sales,
    (SELECT SUM(t.Target) FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date"
       WHERE d.YearMonth IS NOT DISTINCT FROM m.YearMonth) AS tgt
  FROM m),
w AS (
  SELECT YearMonth, sales, LAG(sales) OVER o AS psales, tgt, LAG(tgt) OVER o AS ptgt
  FROM v WINDOW o AS (ORDER BY YearMonth NULLS FIRST)),
r AS (
  SELECT *, CASE WHEN tgt IS NOT NULL OR ptgt IS NOT NULL THEN COALESCE(tgt, 0) - COALESCE(ptgt, 0) END AS chg FROM w)
SELECT * FROM r
WHERE sales IS NOT NULL OR psales IS NOT NULL OR tgt IS NOT NULL OR ptgt IS NOT NULL OR chg IS NOT NULL
ORDER BY YearMonth NULLS FIRST
