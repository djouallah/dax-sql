-- Sales of the products priced over 500 (names treated as Product[Name]).
SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
WHERE p.Name IN (SELECT Name || '' FROM Product WHERE Price > 500)
