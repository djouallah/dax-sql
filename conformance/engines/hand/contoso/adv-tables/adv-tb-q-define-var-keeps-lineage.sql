-- The variable's rows (products priced 60 or more) filter Product.
WITH hi AS (SELECT DISTINCT Name, Price FROM Product WHERE Price >= 60)
SELECT (SELECT count(*) FROM hi),
       (SELECT sum(f.Amount) FROM Sales f JOIN Product p ON p.ProductKey = f.ProductKey
        WHERE (p.Name, p.Price) IN (SELECT (Name, Price) FROM hi))
