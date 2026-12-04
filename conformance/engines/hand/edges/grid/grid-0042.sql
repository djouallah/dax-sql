SELECT StoreKey, Promo, SUM(Quantity) AS v FROM Sales GROUP BY StoreKey, Promo
