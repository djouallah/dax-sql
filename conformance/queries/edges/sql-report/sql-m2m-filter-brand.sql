-- note: many-to-many: a filter on the brand, groups by year and store
SELECT 'Date'[Year], Store.Store, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales FROM model WHERE Product.Brand IN ('Contoso', 'Ünïcorn') GROUP BY ALL
