SELECT (SELECT count(*) FROM Staff WHERE ManagerKey IS NULL),
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color IN ('Purple', 'Red')),
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE (p.Color, p.CategoryKey) IN (('Red', 1), ('Blue', 2)))
