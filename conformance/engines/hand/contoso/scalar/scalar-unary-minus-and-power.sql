-- ^ binds tighter than a sign: -2^2 is -(2^2).
SELECT -power(2, 2), power(2, -1), power(-2, 2), 0 - power(2, 2), -power(2, 3)
