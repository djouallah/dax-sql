-- Red quantity; ALLSELECTED puts back the outer Red filter; REMOVEFILTERS clears it.
SELECT sum(s.Qty) FILTER (WHERE p.Color = 'Red'), sum(s.Qty) FILTER (WHERE p.Color = 'Red'), sum(s.Qty)
FROM Sales s JOIN Product p USING (ProductKey)
