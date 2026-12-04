-- FORMAT by a pattern each row chooses: #,##0 for a price of 100 or more, 0.00 otherwise
SELECT Name,
  CASE WHEN Price >= 100 THEN format('{:,}', round(Price::DECIMAL(38, 10), 0)::DECIMAL(38, 0)::HUGEINT)
       ELSE printf('%.2f', round(Price::DECIMAL(38, 10), 2)) END
FROM Product
ORDER BY Name
