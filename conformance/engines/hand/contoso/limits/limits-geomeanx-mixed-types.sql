-- GEOMEANX: only the rows whose value is a number (price over 100) count, the text ones are skipped
SELECT exp(avg(ln(Price))) FROM Product WHERE Price > 100
