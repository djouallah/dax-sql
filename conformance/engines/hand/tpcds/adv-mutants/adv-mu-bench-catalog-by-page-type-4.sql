-- promotion is not filtered by item through an active relationship: every category counts all promotions;
-- with p_item_sk -> i_item_sk active, the promotions of the category's items. item has its blank row
-- (promotion_to_item does not rely on referential integrity): its group takes promotions whose item is unmatched
WITH c AS (SELECT DISTINCT i_category FROM item UNION SELECT NULL),
     n AS (SELECT count(*) AS n FROM promotion),
     p AS (SELECT i.i_category, count(*) AS k FROM promotion p LEFT JOIN item i ON i.i_item_sk = p.p_item_sk GROUP BY ALL)
SELECT c.i_category, n.n, p.k FROM c CROSS JOIN n LEFT JOIN p ON p.i_category IS NOT DISTINCT FROM c.i_category
ORDER BY c.i_category NULLS FIRST
