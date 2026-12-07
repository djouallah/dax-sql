-- note: one condition over two tables, with the target
SELECT Product.Brand, AGG("Sales Amount") AS sales, AGG("Target Amount") AS target FROM model WHERE Country.Country = 'France' OR Product.Color = 'Red' GROUP BY ALL
