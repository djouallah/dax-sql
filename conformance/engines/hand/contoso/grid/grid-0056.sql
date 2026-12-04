SELECT d.Quarter,
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Date e ON r.Date = e.Date WHERE e.Quarter = d.Quarter),
  (SELECT sum(s.Qty) FROM Sales s JOIN Date e ON s.OrderDate = e.Date WHERE e.Quarter = d.Quarter)
FROM (SELECT DISTINCT Quarter FROM Date) d
