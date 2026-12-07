-- note: a three-level product snowflake with margin
SELECT Category.Category, Subcategory.Subcategory, Product.Brand, AGG(Margin) AS margin, AGG("Margin %") AS pct FROM model WHERE Customer.Country IN ('France', 'Germany') GROUP BY ALL
