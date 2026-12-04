-- Doubles at the ends of their range; as text with 15 significant digits.
SELECT 1E308::DOUBLE * 10 > 1E308::DOUBLE, 1E-320::DOUBLE > 0, 1E-300::DOUBLE * 1E-300::DOUBLE, format('{:.15G}', 1E-320::DOUBLE),
  format('{:.15G}', 1.7976931348623157E308::DOUBLE), 1E-300::DOUBLE * 1E-300::DOUBLE = 0, -1E308::DOUBLE * 10 < -1E308::DOUBLE
