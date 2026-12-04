-- distinct colors, distinct (color, category) pairs of Product's rows
SELECT (SELECT count(*) FROM (SELECT DISTINCT Color FROM Product)), (SELECT count(*) FROM (SELECT DISTINCT Color, CategoryKey FROM Product))
