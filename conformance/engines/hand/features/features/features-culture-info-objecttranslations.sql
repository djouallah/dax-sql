-- ObjectType: TOM's ObjectType (Table 3, Column 4, Measure 8, Hierarchy 9, Level 10, Perspective 29); Property: TranslatedProperty (Caption 1, Description 2, DisplayFolder 3)
SELECT * FROM (VALUES
  ('fr-FR', 3, 1, 'Ventes'),
  ('fr-FR', 4, 1, 'Montant'),
  ('fr-FR', 4, 1, 'Quantité'),
  ('fr-FR', 8, 1, 'Montant des ventes'),
  ('fr-FR', 8, 3, 'Chiffres'),
  ('fr-FR', 3, 1, 'Produit'),
  ('fr-FR', 4, 1, 'Catégorie'),
  ('fr-FR', 4, 1, 'Couleur'),
  ('fr-FR', 4, 2, 'La couleur du produit'),
  ('fr-FR', 9, 1, 'Hiérarchie produit'),
  ('fr-FR', 10, 1, 'Catégorie'),
  ('fr-FR', 29, 1, 'Ventes seulement'),
  ('de-DE', 3, 1, 'Umsatz'),
  ('de-DE', 8, 1, 'Umsatzbetrag'),
  ('de-DE', 3, 1, 'Filiale'),
  ('de-DE', 4, 1, 'Land')
) t(cu, ot, p, v)
ORDER BY cu, ot, p, v
