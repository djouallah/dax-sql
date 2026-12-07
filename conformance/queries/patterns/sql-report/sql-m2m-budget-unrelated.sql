-- note: a dimension that does not reach the budget
SELECT Customer.Country, AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
