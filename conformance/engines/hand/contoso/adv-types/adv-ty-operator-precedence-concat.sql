-- & binds looser than + - * ^ and the sign; numbers become text in their shortest form
SELECT (1 + 2)::VARCHAR || 3::VARCHAR,
       (2 * 3)::VARCHAR || 4::VARCHAR || 5::VARCHAR,
       '1' || (CAST('2' AS DOUBLE) + 3)::BIGINT::VARCHAR,
       (-1)::VARCHAR || '',
       printf('%.15g', power(2, 3)) || '',
       (10 - 2)::VARCHAR || 1::VARCHAR
