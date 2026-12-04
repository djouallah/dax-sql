-- Calculation group items (names and ordinals from the model) applied to distinct buyers of 2024.
WITH cy AS (SELECT nullif(count(DISTINCT s.CustomerKey), 0) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2024),
py AS (SELECT nullif(count(DISTINCT s.CustomerKey), 0) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2023),
items(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
v AS (
  SELECT i.name, i.ord,
         CASE i.name WHEN 'Current' THEN cy.n WHEN 'PY' THEN py.n
                     WHEN 'YoY' THEN CASE WHEN cy.n IS NOT NULL AND py.n IS NOT NULL THEN cy.n - py.n END
                     WHEN 'YoY %' THEN (CASE WHEN cy.n IS NOT NULL AND py.n IS NOT NULL THEN cy.n - py.n END) / nullif(py.n, 0)
                     WHEN 'YTD' THEN cy.n WHEN 'MAT' THEN cy.n END AS c,
         py.n AS set_py,
         CASE WHEN i.name = 'PY' THEN py.n ELSE cy.n END AS keep_py
  FROM items i, cy, py)
SELECT * FROM v WHERE c IS NOT NULL OR set_py IS NOT NULL OR keep_py IS NOT NULL ORDER BY ord
