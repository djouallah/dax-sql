-- Promo <> FALSE: a blank Promo counts as FALSE
SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales WHERE COALESCE(Promo, false) <> false
