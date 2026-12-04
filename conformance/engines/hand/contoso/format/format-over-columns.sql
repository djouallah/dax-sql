-- FORMAT of columns per row: the negated price by $#,##0.00;($#,##0.00) and the key zero padded
SELECT Name,
  CASE WHEN -Price < 0 THEN '($' || format('{:,.2f}', abs(-Price)) || ')' ELSE '$' || format('{:,.2f}', -Price) END,
  lpad(CAST(ProductKey AS VARCHAR), 3, '0')
FROM Product
WHERE Price >= 800
