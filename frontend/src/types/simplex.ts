export type OptimizationType = 'max' | 'min'
export type ConstraintOperator = '<=' | '>=' | '='
export type VariableRestriction = 'non_negative' | 'unrestricted'
export type AntiCyclingRule = 'dantzig_bland' | 'bland' | 'dantzig'
export type SolverStatus =
  | 'optimal'
  | 'multiple_optimal'
  | 'infeasible'
  | 'unbounded'
  | 'iteration_limit'
  | 'numerical_error'

export interface ConstraintInput {
  coefficients: number[]
  operator: ConstraintOperator
  rhs: number
  name?: string
}

export interface LPProblemInput {
  optimization_type: OptimizationType
  objective_coefficients: number[]
  constraints: ConstraintInput[]
  variable_restrictions?: VariableRestriction[]
  variable_names?: string[]
  epsilon?: number
  max_iterations?: number
  anti_cycling_rule?: AntiCyclingRule
}

export interface VariableMapping {
  original_name: string
  restriction: VariableRestriction
  standard_names: string[]
  expression: string
}

export interface AuxiliaryVariableInfo {
  name: string
  kind: 'slack' | 'surplus' | 'artificial'
  kind_label_fr: string
  constraint_index: number
  coefficient: number
  description: string
}

export interface NormalizationStep {
  constraint_index: number
  original_expression: string
  normalized_expression: string
  reason: string
}

export interface StandardFormResponse {
  original_objective_expression: string
  original_constraints_expressions: string[]
  objective_transformation_note: string
  normalization_steps: NormalizationStep[]
  unrestricted_substitutions: VariableMapping[]
  slack_variables: AuxiliaryVariableInfo[]
  surplus_variables: AuxiliaryVariableInfo[]
  artificial_variables: AuxiliaryVariableInfo[]
  requires_phase_one: boolean
  phase1_objective_expression: string | null
  standard_objective_expression: string
  standard_constraints_expressions: string[]
  non_negativity_expression: string
  standard_variable_names: string[]
  decision_standard_variable_names: string[]
  matrix_A: number[][]
  vector_b: number[]
  vector_c: number[]
  augmented_variable_names: string[]
  matrix_A_augmented: number[][]
  vector_c_phase1: number[] | null
  initial_basis_names: string[]
}

export interface IterationStep {
  iteration: number
  phase: 1 | 2
  phase_iteration: number
  tableau: number[][]
  variable_names: string[]
  basic_variables: string[]
  non_basic_variables: string[]
  basic_solution: Record<string, number>
  full_solution: Record<string, number>
  reduced_costs: Record<string, number>
  objective_value: number
  original_objective_value: number | null
  entering_variable: string | null
  entering_col_index: number | null
  leaving_variable: string | null
  leaving_row_index: number | null
  pivot_element: number | null
  pivot_column: number[] | null
  ratios: (number | null)[] | null
  rule_used: string
  is_degenerate: boolean
  status_at_step: string
  explanation: string
}

export interface PhaseTransitionInfo {
  phase1_executed: boolean
  phase1_optimal_value: number | null
  feasible: boolean
  artificial_variables_in_final_basis: string[]
  cleanup_actions: string[]
  initial_phase2_basis: string[]
  summary: string
}

export interface AlternativeSolution {
  decision_variables: Record<string, number>
  all_standard_variables: Record<string, number>
  basis: string[]
  objective_value: number
}

export interface SimplexResultResponse {
  status: SolverStatus
  status_label_fr: string
  status_explanation_fr: string
  optimization_type: OptimizationType
  optimal_objective_value: number | null
  standard_objective_value: number | null
  decision_variables: Record<string, number> | null
  slack_and_surplus_values: Record<string, number> | null
  final_basis: string[] | null
  final_tableau: number[][] | null
  final_variable_names: string[] | null
  total_iterations: number
  phase1_iterations: number
  phase2_iterations: number
  execution_time_ms: number
  epsilon_used: number
  degeneracy_detected: boolean
  bland_rule_activated: boolean
  alternative_solutions: AlternativeSolution[]
  standard_form: StandardFormResponse
  phase_transition: PhaseTransitionInfo
  iterations: IterationStep[]
}

export interface Point2D {
  x1: number
  x2: number
  label: string | null
  objective_value: number | null
  is_optimal: boolean
}

export interface ConstraintLine2D {
  name: string
  expression: string
  operator: ConstraintOperator
  a1: number
  a2: number
  b: number
  x1_coords: number[]
  x2_coords: number[]
  feasible_side_point: Point2D | null
  forbidden_side_segments: number[][]
}

export interface ObjectiveLine2D {
  z_value: number
  x1_coords: number[]
  x2_coords: number[]
  label: string
}

export interface GraphicalResponse {
  available: boolean
  unavailable_reason: string | null
  status: string
  status_label_fr: string
  optimization_type: OptimizationType
  x_range: number[]
  y_range: number[]
  variable_names: string[]
  non_negative: boolean[]
  is_feasible: boolean
  is_bounded: boolean
  feasible_dimension: 'empty' | 'point' | 'segment' | 'polygon'
  feasible_polygon_vertices: Point2D[]
  extreme_vertices: Point2D[]
  optimal_vertices: Point2D[]
  optimal_objective_value: number | null
  constraint_lines: ConstraintLine2D[]
  non_negativity_lines: ConstraintLine2D[]
  objective_coefficients: number[]
  optimal_level_line: ObjectiveLine2D | null
  sample_level_lines: ObjectiveLine2D[]
  z_slider_min: number
  z_slider_max: number
  z_slider_default: number
  gradient_vector: number[]
  explanation_fr: string
}

export interface ExampleProblem {
  id: string
  title: string
  category: string
  description: string
  expected_status: SolverStatus
  expected_summary: string
  problem: LPProblemInput
}

export type PdfLanguage = 'fr' | 'en'

export interface UserProfile {
  id: number
  full_name: string
  email: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: UserProfile
}

export interface ParseTextResponse {
  problem: LPProblemInput
  detected_mode: 'equations' | 'natural_language'
  summary_fr: string
  warnings: string[]
}

export type AppPage =
  | 'dashboard'
  | 'formulation'
  | 'solver'
  | 'graphical'
  | 'results'
  | 'examples'
  | 'documentation'
  | 'about'
