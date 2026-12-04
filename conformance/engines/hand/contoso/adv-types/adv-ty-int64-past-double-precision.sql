-- whole numbers are 64-bit integers (exact); with a decimal or a division they are doubles; a double
-- as text has 15 significant digits
SELECT 9007199254740993::BIGINT + 0, 9007199254740993::DOUBLE + 0.0::DOUBLE, 9007199254740993::BIGINT * 1, 9007199254740993::DOUBLE / 1,
  CAST(9007199254740993::BIGINT AS VARCHAR), 123456789012345678::BIGINT + 1, printf('%.15G', 9007199254740993::DOUBLE + 0.0::DOUBLE)
