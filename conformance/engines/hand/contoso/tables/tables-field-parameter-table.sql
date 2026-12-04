-- The field parameter table, as the model defines it.
SELECT * FROM (VALUES ('Sales', '''Sales''[Sales Amount]', 0::BIGINT), ('Quantity', '''Sales''[Quantity]', 1::BIGINT), ('Color', '''Product''[Color]', 2::BIGINT)) t(a, b, c)
