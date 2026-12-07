-- note: a customer dimension, which reaches sales both ways and not the target
SELECT Customer.Segment, AGG("Target Amount") AS target, AGG("Sales Amount") AS sales FROM model GROUP BY ALL
