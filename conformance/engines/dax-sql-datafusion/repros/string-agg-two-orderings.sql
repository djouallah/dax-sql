-- Two aggregates of one query, each with its own ORDER BY.
CREATE TABLE p (name VARCHAR, color VARCHAR, price DOUBLE);
INSERT INTO p VALUES ('Bike', 'Red', 3), ('Cap', 'Blue', 1), ('Helmet', 'Black', 2);
SELECT string_agg(name, ', ' ORDER BY price DESC) AS a, string_agg(color, '/' ORDER BY color) AS b FROM p;
