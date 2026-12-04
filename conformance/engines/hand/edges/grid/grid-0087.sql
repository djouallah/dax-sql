-- Promo = FALSE: a blank Promo counts as FALSE
SELECT "Line Number", SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE COALESCE(Promo, false) = false GROUP BY "Line Number"
