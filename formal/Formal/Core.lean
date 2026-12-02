/-
The plan's relations as bags: a relation is a list of rows, read in any order (an answer is
compared as a multiset, or by its ORDER BY). A row is its columns' values, each under the column's
id (plan.js gives every column an id unique in the query, so a row of a join is the left's row
then the right's).

These are the operators the evaluator (Eval.lean) runs and the proofs (Proofs.lean) are about: the
same definitions, so what is proved is of what is run.
-/
import Formal.Value

namespace Formal

abbrev Row := List (Nat × Value)

/-- σ: the rows the condition holds for (TRUE; not FALSE, not unknown). -/
def selectT (p : Row → Tri) (rs : List Row) : List Row :=
  rs.filter (fun r => (p r).isT)

/-- ×: each row of the left with each of the right. -/
def crossJoin : List Row → List Row → List Row
  | [], _ => []
  | x :: xs, r => r.map (x ++ ·) ++ crossJoin xs r

/-- ⋈: each row of the left with each of the right the condition holds for. -/
def innerJoin (on : Row → Tri) : List Row → List Row → List Row
  | [], _ => []
  | x :: xs, r => (r.map (x ++ ·)).filter (fun z => (on z).isT) ++ innerJoin on xs r

/-- A row of the left with none of the right: itself, the right's columns NULL (`pad`). -/
def padIfEmpty (pad : Row) (x : Row) : List Row → List Row
  | [] => [x ++ pad]
  | y :: ys => y :: ys

/-- ⟕: the inner join, and each row of the left that matches none, padded. -/
def leftJoin (pad : Row) (on : Row → Tri) : List Row → List Row → List Row
  | [], _ => []
  | x :: xs, r =>
    padIfEmpty pad x ((r.map (x ++ ·)).filter (fun z => (on z).isT)) ++ leftJoin pad on xs r

/-- Apply: `f` (the right, read with the left's row) for each row of the left. -/
def applyRows (f : Row → List Row) : List Row → List Row
  | [] => []
  | x :: xs => (f x).map (x ++ ·) ++ applyRows f xs

/-- Outer apply: a row of the left with none of the right kept, padded. -/
def applyOuter (pad : Row) (f : Row → List Row) : List Row → List Row
  | [] => []
  | x :: xs => padIfEmpty pad x ((f x).map (x ++ ·)) ++ applyOuter pad f xs

/-- π: each row as the items make it. -/
def projectRows (f : Row → Row) (rs : List Row) : List Row := rs.map f

end Formal
