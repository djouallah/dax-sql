-- plus1 (precedence 20) around PY (10), applied once to each measure the query names; 2024 -> 2023.
WITH r AS (SELECT sum(x.ReturnQty) AS v FROM Returns x JOIN "Date" d ON d.Date = x.Date WHERE d.Year = 2023),
q AS (SELECT sum(s.Qty) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2023)
SELECT coalesce(CASE WHEN q.v IS NULL OR q.v = 0 THEN NULL ELSE r.v::DOUBLE / q.v END, 0) + 1,
       coalesce(q.v, 0) + 1, coalesce(r.v, 0) + 1
FROM r, q
