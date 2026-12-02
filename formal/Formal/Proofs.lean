/-
The laws the optimizer's passes rely on, proved of the operators the evaluator runs (Core.lean).
They hold for every condition, every row and every bag; whether a pass applies one only where it
holds is what the per-pass comparison (conformance/tools/formal.mjs) checks, on tiny tables.

- `key_iff`: ≡ is = or both NULL (a join on a column that may be blank, passes/joins.js).
- `select_inner`: a σ over a ⋈ is the ⋈ on both conditions (fuse, joins, outer).
- `inner_select_cross`: a ⋈ is a σ over the × (unnest, decorrelate).
- `apply_select_cross`: an apply of a σ reading the left's row is a σ over the × (decorrelate,
  unnest: a correlated filter becomes a join).
- `applyOuter_select_left`: an outer apply of such a σ is a ⟕ (the same, outer).
- `select_left_rejecting`: a σ that holds for no row the ⟕ pads makes the ⟕ a ⋈ (outer.js).
- `project_project`: two π are one (inline, fuse).
-/
import Formal.Core

namespace Formal

theorem eq_null_left (b : Value) : eqV .null b = .u := by
  simp [eqV, Value.isNull]

theorem key_iff (a b : Value) :
    keyV a b = true ↔ (eqV a b = .t ∨ (a.isNull = true ∧ b.isNull = true)) := by
  unfold keyV eqV
  cases a.isNull <;> cases b.isNull <;> cases veq a b <;> simp

theorem and3_isT (a b : Tri) : (and3 a b).isT = (a.isT && b.isT) := by
  cases a <;> cases b <;> rfl

theorem filter_filter' {α : Type} (p q : α → Bool) (xs : List α) :
    (xs.filter q).filter p = xs.filter (fun a => q a && p a) := by
  induction xs with
  | nil => rfl
  | cons a as ih =>
    cases hq : q a <;> cases hp : p a <;> simp [List.filter_cons, hq, hp, ih]

theorem select_inner (p on : Row → Tri) (l r : List Row) :
    selectT p (innerJoin on l r) = innerJoin (fun z => and3 (on z) (p z)) l r := by
  induction l with
  | nil => rfl
  | cons x xs ih =>
    simp only [selectT] at ih ⊢
    simp only [innerJoin, List.filter_append]
    rw [ih, filter_filter']
    simp only [and3_isT]

theorem inner_select_cross (on : Row → Tri) (l r : List Row) :
    innerJoin on l r = selectT on (crossJoin l r) := by
  induction l with
  | nil => rfl
  | cons x xs ih =>
    simp only [selectT] at ih ⊢
    simp only [innerJoin, crossJoin, List.filter_append]
    rw [ih]

theorem map_filter_comm (x : Row) (p : Row → Tri) (r : List Row) :
    (r.filter (fun y => (p (x ++ y)).isT)).map (x ++ ·) = (r.map (x ++ ·)).filter (fun z => (p z).isT) := by
  induction r with
  | nil => rfl
  | cons y ys ih =>
    cases h : (p (x ++ y)).isT <;> simp [List.filter_cons, h, ih]

theorem apply_select_cross (p : Row → Tri) (l r : List Row) :
    applyRows (fun x => selectT (fun y => p (x ++ y)) r) l = selectT p (crossJoin l r) := by
  induction l with
  | nil => rfl
  | cons x xs ih =>
    simp only [selectT] at ih ⊢
    simp only [applyRows, crossJoin, List.filter_append]
    rw [map_filter_comm, ih]

theorem applyOuter_select_left (pad : Row) (on : Row → Tri) (l r : List Row) :
    applyOuter pad (fun x => selectT (fun y => on (x ++ y)) r) l = leftJoin pad on l r := by
  induction l with
  | nil => rfl
  | cons x xs ih =>
    simp only [selectT] at ih ⊢
    simp only [applyOuter, leftJoin]
    rw [map_filter_comm, ih]

theorem filter_padIfEmpty (p : Row → Tri) (pad x : Row) (m : List Row)
    (h : (p (x ++ pad)).isT = false) :
    (padIfEmpty pad x m).filter (fun r => (p r).isT) = m.filter (fun r => (p r).isT) := by
  cases m with
  | nil => simp [padIfEmpty, List.filter_cons, h]
  | cons y ys => rfl

theorem select_left_rejecting (pad : Row) (p on : Row → Tri) (l r : List Row)
    (h : ∀ x, (p (x ++ pad)).isT = false) :
    selectT p (leftJoin pad on l r) = selectT p (innerJoin on l r) := by
  induction l with
  | nil => rfl
  | cons x xs ih =>
    simp only [selectT] at ih ⊢
    simp only [leftJoin, innerJoin, List.filter_append]
    rw [ih, filter_padIfEmpty p pad x _ (h x)]

theorem project_project (f g : Row → Row) (rs : List Row) :
    projectRows g (projectRows f rs) = projectRows (fun r => g (f r)) rs := by
  induction rs with
  | nil => rfl
  | cons x xs ih =>
    simp only [projectRows, List.map_cons] at ih ⊢
    rw [ih]

end Formal
