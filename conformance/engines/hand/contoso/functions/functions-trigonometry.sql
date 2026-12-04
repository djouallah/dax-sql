-- The trigonometric and hyperbolic functions of the DAX's arguments.
SELECT sin(0.5), cos(0.5), tan(0.5), asin(0.5), acos(0.5), atan(0.5), 1 / tan(0.5), pi() / 2 - atan(0.5),
       sinh(0.5), cosh(0.5), tanh(0.5), asinh(0.5), acosh(1.5), atanh(0.5), 1 / tanh(0.5), 0.5 * ln((1.5 + 1) / (1.5 - 1)),
       degrees(pi()), radians(180), sqrt(2 * pi())
