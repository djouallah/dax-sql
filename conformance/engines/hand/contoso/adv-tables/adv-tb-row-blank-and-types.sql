-- BLANK, TRUE, DATE(2024, 2, 29), CURRENCY(1.23456) (four decimals), INT(-2.5) (rounds down).
SELECT NULL, true, make_date(2024, 2, 29)::TIMESTAMP, round(1.23456, 4)::DECIMAL(18, 4), floor(-2.5)::BIGINT
