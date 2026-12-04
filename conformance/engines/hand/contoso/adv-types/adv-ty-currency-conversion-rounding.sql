-- CURRENCY rounds the decimal value to 4 places, half away from zero; of a text, the number it reads.
SELECT round(1.23455::DECIMAL(38, 10), 4)::DOUBLE, round(-1.23455::DECIMAL(38, 10), 4)::DOUBLE,
       round(1.00005::DECIMAL(38, 10), 4)::DOUBLE, round(1.00015::DECIMAL(38, 10), 4)::DOUBLE,
       round(0.00004::DECIMAL(38, 10), 4)::DOUBLE, round(-0.00005::DECIMAL(38, 10), 4)::DOUBLE,
       round('12.345678'::DECIMAL(38, 10), 4)::DOUBLE, round(2.00025::DECIMAL(38, 10), 4)::DOUBLE
