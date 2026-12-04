-- a blank boolean: false under NOT and = FALSE, not under == FALSE
SELECT
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE Promo),
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE NOT coalesce(Promo, false)),
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE coalesce(Promo, false) = false),
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE Promo IS NOT NULL AND Promo = false),
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE Promo IS NULL),
  (SELECT sum(CASE WHEN Promo THEN 1 ELSE 0 END) FROM Sales),
  (SELECT NULLIF(count(*), 0) FROM Sales WHERE coalesce(Promo, false) = false)
