-- Contoso products in 2023. ALLSELECTED and ALL of the color both give the Contoso 2023 total;
-- the colors listed are the Contoso colors (Date does not filter Product).
WITH cols AS (SELECT DISTINCT Color FROM Product WHERE Brand = 'Contoso'),
s AS (
  SELECT p.Color, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey JOIN "Date" d ON d.Date = sa."Order Date"
  WHERE p.Brand = 'Contoso' AND d.Year = 2023),
t AS (SELECT sum(amt) AS t FROM s),
lst AS (SELECT string_agg(Color, ', ' ORDER BY Color) AS l FROM cols)
SELECT cols.Color, (SELECT sum(amt) FROM s WHERE s.Color = cols.Color), t.t, t.t, lst.l,
       (SELECT sum(amt) FROM s WHERE s.Color = cols.Color) / nullif(t.t, 0)
FROM cols, t, lst
ORDER BY cols.Color
