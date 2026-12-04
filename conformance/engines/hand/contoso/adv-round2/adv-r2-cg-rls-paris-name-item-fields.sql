-- The Name item turns each SWITCH branch's measure into its name.
SELECT f, o, m FROM (VALUES ('Sales', 0, 'Sales Amount'), ('Quantity', 1, 'Quantity'), ('Color', 2, 'Orders')) t(f, o, m) ORDER BY o
