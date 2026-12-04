SELECT year('2024-03-05'::DATE), month('2024-03-05'::DATE), day('2024-03-05'::DATE), hour('2024-03-05 13:45:00'::TIMESTAMP),
       datediff('day', '2024-01-01'::DATE, '2024-03-05'::DATE), last_day('2024-03-05'::DATE)::TIMESTAMP,
       ('2024-01-31'::DATE + INTERVAL 1 MONTH)::TIMESTAMP, dayofweek('2024-03-05'::DATE) + 1
