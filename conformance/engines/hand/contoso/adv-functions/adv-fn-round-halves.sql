SELECT round(2.5, 0), round(-2.5, 0), round(1250, -2), round(0.285, 2), round(1.005, 2),
  -ceil(abs(-1.1)), -floor(abs(-1.9)), ceil(1234.5 / 100) * 100, round(NULL::DOUBLE, 2), round(1.2345, round(2.9)::INT)
