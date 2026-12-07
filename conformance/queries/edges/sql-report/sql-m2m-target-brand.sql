-- note: many-to-many: sales grouped by the target table's own brand
SELECT Target.Brand, AGG("Sales Amount") AS sales, AGG("Target Amount") AS target FROM model GROUP BY ALL
