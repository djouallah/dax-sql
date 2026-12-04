SELECT CASE WHEN coalesce(sum(available_mwh), 0) = 0 THEN NULL ELSE 100 * sum(curtailed_mwh)::DOUBLE / sum(available_mwh)::DOUBLE END AS v FROM fct_curtailment
