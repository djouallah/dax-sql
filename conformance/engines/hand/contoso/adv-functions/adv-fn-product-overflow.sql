-- PRODUCT as exp of the sum of logs: a fixed decimal's logs are of its scaled value (x 10^4), the scale taken out after;
-- doubles' and integers' logs directly
SELECT (SELECT exp(sum(ln(Amount::DOUBLE * 10000)) - count(*) * ln(10000)) FROM Sales),
  (SELECT exp(sum(ln(Price))) FROM Product),
  (SELECT exp(sum(ln(Qty::DOUBLE))) FROM Sales),
  (SELECT exp(sum(ln(Amount::DOUBLE * 1.0 * 10000)) - count(*) * ln(10000)) FROM Sales)
