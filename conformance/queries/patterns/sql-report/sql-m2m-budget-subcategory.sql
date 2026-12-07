-- note: a dimension finer than the budget's: the category's budget on each subcategory
SELECT Category.Category, Subcategory.Subcategory, AGG("Budget Amount") AS budget, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
