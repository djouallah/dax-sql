-- note: filters on two tables and a year
SELECT Customer.Customer, AGG("Sales Amount") AS sales FROM model WHERE Category.Category IN ('Bikes') AND 'Date'[Year] = 2024 GROUP BY ALL
