SELECT i.brand, st.state, SUM(s.sales_amount) AS total_sales
FROM store_sales s
LEFT JOIN item i ON s.item_id = i.item_id
LEFT JOIN store st ON s.store_id = st.store_id
GROUP BY i.brand, st.state
