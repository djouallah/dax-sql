-- note: one condition over a many-to-many table's two sides: a year or a category, on the budget
SELECT Category.Category, AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model WHERE 'Date'[Year] = 2024 OR Category.Category = 'Bikes' GROUP BY ALL
