-- roles: France
-- note: a role over customers, under the bridge and the budget
SELECT Account."Account Type", Category.Category, AGG("Sales Amount") AS sales, AGG("Budget Amount") AS budget FROM model GROUP BY ALL
