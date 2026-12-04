-- Two items selected (PY and YOY): no calculation item applies; plain sales of 2024.
SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024
