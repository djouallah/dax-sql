SELECT left('Hello', 2), upper('ab'), length('abc'), year(DATE '2024-03-05'), last_day(DATE '2024-02-10')::TIMESTAMP,
       format('{:,.2f}', 1234.5), strftime(DATE '2024-03-05', '%Y-%m-%d'),
       CASE 2 WHEN 1 THEN 'one' WHEN 2 THEN 'two' ELSE 'other' END,
       datediff('month', DATE '2024-01-01', DATE '2024-03-01'), -1, round(2.5::DECIMAL(10,2), 0)::BIGINT,
       contains(lower('Hello'), lower('ELL')), (make_date(2024, 1, 1) + INTERVAL 13 MONTH)::TIMESTAMP
