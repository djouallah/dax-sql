select d.d_year, st.s_state, count(*) from store_sales s
left join date_dim d on s.ss_sold_date_sk = d.d_date_sk_1
left join store st on s.ss_store_sk = st.s_store_sk
group by d.d_year, st.s_state
