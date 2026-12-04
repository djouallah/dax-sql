-- TREATAS on store fails on store's ghost; by year with date's ghost group
select d.d_year, count(*) from store_sales s
left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1
left join store st on s.ss_store_sk = st.s_store_sk
where st.s_store_sk is not null and st.s_state = 'TN'
group by d.d_year
