-- note: many-to-many totals under a color filter, no group
SELECT AGG("Target Amount") AS target, AGG("Sales Amount") AS sales, AGG("Sales vs Target") AS vs FROM model WHERE Product.Color = 'Black'
