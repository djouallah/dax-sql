-- Products on or after (price 50 descending, name "M" ascending): a lower price, or the same price and a name from "M" on.
SELECT Name, Price FROM Product
WHERE Price < 50 OR (Price = 50 AND lower(Name) >= lower('M'))
ORDER BY Price DESC, Name
