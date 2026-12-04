-- Sales Amount redefined in the query as the quantity: the query's references and the PY item on
-- them read it; the model's measures (the Metric measure, Margin) keep the model's Sales Amount.
-- By category in 2024: quantity, 2023's quantity, sales, sales - cost.
WITH s AS (SELECT c.Category, d.Year, sum(sa.Quantity) AS q, sum(sa.Quantity * sa."Net Price") AS amt, sum(sa.Quantity * sa."Unit Cost") AS cost
           FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
           JOIN "Date" d ON d."Date" = sa."Order Date" WHERE d.Year IN (2023, 2024) GROUP BY ALL),
r AS (SELECT c.Category, cur.q AS q, py.q AS pq, cur.amt AS ms, cur.amt - cur.cost AS m
      FROM Category c LEFT JOIN s cur ON cur.Category = c.Category AND cur.Year = 2024
      LEFT JOIN s py ON py.Category = c.Category AND py.Year = 2023)
SELECT * FROM r WHERE q IS NOT NULL OR pq IS NOT NULL OR ms IS NOT NULL OR m IS NOT NULL ORDER BY Category
