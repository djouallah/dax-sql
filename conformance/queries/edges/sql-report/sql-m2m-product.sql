-- note: many-to-many: the target of each product's brand, by product
SELECT Product.Product, Product.Brand, AGG("Target Amount") AS target FROM model GROUP BY ALL
