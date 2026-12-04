-- numbers become text with up to 15 significant digits, booleans TRUE / FALSE, dates m/d/yyyy [h:mm:ss AM]
SELECT length(upper(printf('%.15g', 1 / 3))),
       length(upper(printf('%.15g', 1e20::DOUBLE))),
       upper(CAST(true AS VARCHAR)),
       length(strftime(DATE '2024-01-05', '%-m/%-d/%Y')),
       left(printf('%.15g', 0.1::DOUBLE + 0.2::DOUBLE), 5),
       replace(printf('%.15g', 1234.5::DOUBLE), '.', ','),
       length(CAST(CAST(1.5 AS DECIMAL(19, 4)) AS DOUBLE)::VARCHAR),
       trim(12::VARCHAR),
       lower(strftime(TIMESTAMP '2024-01-05 15:04:09', '%-m/%-d/%Y %-I:%M:%S %p')),
       length(printf('%.15g', -0.0::DOUBLE))
