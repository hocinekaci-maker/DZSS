"""Module de résolution et de visualisation graphique 2D (méthode géométrique exacte).

Calcule par géométrie analytique :
- L'intersection exacte des demi-plans (découpage de Sutherland-Hodgman + énumération des sommets).
- Les sommets extrêmes de la région réalisable.
- La bornitude exacte via le cône de récession en 2D.
- Les droites frontières des contraintes (avec hachures du côté interdit comme dans le cours de référence).
- Les droites iso-valeur de la fonction objectif et le vecteur gradient.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from app.models.schemas import (
    ConstraintLine2D,
    ConstraintOperator,
    GraphicalResponse,
    LPProblemInput,
    ObjectiveLine2D,
    Point2D,
)
from app.simplex.simplex_solver import solve_lp
from app.simplex.standard_form import format_linear_expr, format_number


@dataclass(frozen=True)
class HalfPlane2D:
    """Demi-plan a1*x1 + a2*x2 <= b."""

    a1: float
    a2: float
    b: float


def _deduplicate_points(pts: list[tuple[float, float]], tol: float = 1e-7) -> list[tuple[float, float]]:
    unique: list[tuple[float, float]] = []
    for x, y in pts:
        if not any(math.hypot(x - ux, y - uy) <= tol for ux, uy in unique):
            unique.append((0.0 if abs(x) < 1e-12 else x, 0.0 if abs(y) < 1e-12 else y))
    return unique


def _satisfies_all(x1: float, x2: float, half_planes: list[HalfPlane2D], tol: float) -> bool:
    for hp in half_planes:
        if hp.a1 * x1 + hp.a2 * x2 > hp.b + tol:
            return False
    return True


def _intersect_lines(
    l1: tuple[float, float, float],
    l2: tuple[float, float, float],
    tol: float = 1e-12,
) -> tuple[float, float] | None:
    a1, b1, c1 = l1
    a2, b2, c2 = l2
    det = a1 * b2 - a2 * b1
    if abs(det) <= tol:
        return None
    x = (c1 * b2 - c2 * b1) / det
    y = (a1 * c2 - a2 * c1) / det
    return (x, y)


def _clip_polygon_half_plane(
    poly: list[tuple[float, float]],
    hp: HalfPlane2D,
    tol: float = 1e-9,
) -> list[tuple[float, float]]:
    """Découpage de Sutherland-Hodgman d'un polygone convexe par a1*x1 + a2*x2 <= b."""
    if not poly:
        return []

    def val(p: tuple[float, float]) -> float:
        return hp.a1 * p[0] + hp.a2 * p[1] - hp.b

    out: list[tuple[float, float]] = []
    n = len(poly)
    for i in range(n):
        curr = poly[i]
        prev = poly[i - 1]
        vc = val(curr)
        vp = val(prev)
        curr_in = vc <= tol
        prev_in = vp <= tol

        if curr_in:
            if not prev_in:
                denom = vp - vc
                if abs(denom) > 1e-15:
                    t = vp / denom
                    t = max(0.0, min(1.0, t))
                    out.append((prev[0] + t * (curr[0] - prev[0]), prev[1] + t * (curr[1] - prev[1])))
            out.append(curr)
        elif prev_in:
            denom = vp - vc
            if abs(denom) > 1e-15:
                t = vp / denom
                t = max(0.0, min(1.0, t))
                out.append((prev[0] + t * (curr[0] - prev[0]), prev[1] + t * (curr[1] - prev[1])))
    return out


def _polygon_area(pts: list[tuple[float, float]]) -> float:
    if len(pts) < 3:
        return 0.0
    area = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        area += x1 * y2 - x2 * y1
    return 0.5 * abs(area)


def _sort_ccw(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    if len(pts) <= 2:
        return sorted(pts)
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    return sorted(pts, key=lambda p: math.atan2(p[1] - cy, p[0] - cx))


def _check_recession_cone_unbounded(half_planes: list[HalfPlane2D]) -> bool:
    """Détermine si le cône de récession {d != 0 : aᵢ·d <= 0} est non vide en 2D."""
    # Normales non nulles
    normals = [(hp.a1, hp.a2) for hp in half_planes if math.hypot(hp.a1, hp.a2) > 1e-12]
    if not normals:
        return True

    # Angles candidats : orthogonaux aux normales + milieux entre angles consécutifs
    angles: list[float] = []
    for a1, a2 in normals:
        ang = math.atan2(a2, a1)
        angles.append((ang + math.pi / 2.0) % (2.0 * math.pi))
        angles.append((ang - math.pi / 2.0) % (2.0 * math.pi))
    angles = sorted(set(round(a, 12) for a in angles))
    candidates = list(angles)
    for i in range(len(angles)):
        a_curr = angles[i]
        a_next = angles[(i + 1) % len(angles)]
        if i + 1 == len(angles):
            mid = (a_curr + (a_next + 2.0 * math.pi)) / 2.0
        else:
            mid = (a_curr + a_next) / 2.0
        candidates.append(mid % (2.0 * math.pi))

    for theta in candidates:
        dx = math.cos(theta)
        dy = math.sin(theta)
        if all(a1 * dx + a2 * dy <= 1e-10 for a1, a2 in normals):
            return True
    return False


def _clip_line_to_box(
    a1: float,
    a2: float,
    b: float,
    x_min: float,
    x_max: float,
    y_min: float,
    y_max: float,
) -> tuple[list[float], list[float]] | None:
    """Découpe la droite a1*x1 + a2*x2 = b sur le rectangle [x_min, x_max] × [y_min, y_max] (Liang-Barsky)."""
    if abs(a1) < 1e-12 and abs(a2) < 1e-12:
        return None

    pts: list[tuple[float, float]] = []
    eps = 1e-9
    if abs(a2) > 1e-12:
        for x in (x_min, x_max):
            y = (b - a1 * x) / a2
            if y_min - eps <= y <= y_max + eps:
                pts.append((x, max(y_min, min(y_max, y))))
    if abs(a1) > 1e-12:
        for y in (y_min, y_max):
            x = (b - a2 * y) / a1
            if x_min - eps <= x <= x_max + eps:
                pts.append((max(x_min, min(x_max, x)), y))

    pts = _deduplicate_points(pts, tol=1e-6)
    if len(pts) < 2:
        return None
    if len(pts) > 2:
        # Prendre les deux points les plus éloignés
        best_pair = (pts[0], pts[1])
        best_d = -1.0
        for i in range(len(pts)):
            for j in range(i + 1, len(pts)):
                d = math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
                if d > best_d:
                    best_d = d
                    best_pair = (pts[i], pts[j])
        pts = [best_pair[0], best_pair[1]]
    return [pts[0][0], pts[1][0]], [pts[0][1], pts[1][1]]


def _build_forbidden_ticks(
    x_coords: list[float],
    y_coords: list[float],
    forb_dx: float,
    forb_dy: float,
    span: float,
    n_ticks: int = 14,
) -> list[list[float]]:
    """Construit de petites hachures vers le demi-plan interdit (style figure 2.1 du PDF)."""
    if len(x_coords) < 2 or len(y_coords) < 2:
        return []
    norm = math.hypot(forb_dx, forb_dy)
    if norm < 1e-12:
        return []
    ux, uy = forb_dx / norm, forb_dy / norm
    tick_len = span * 0.025
    x0, x1 = x_coords[0], x_coords[1]
    y0, y1 = y_coords[0], y_coords[1]
    ticks: list[list[float]] = []
    for k in range(1, n_ticks):
        t = k / n_ticks
        px = x0 + t * (x1 - x0)
        py = y0 + t * (y1 - y0)
        ticks.append([px, py, px + tick_len * ux, py + tick_len * uy])
    return ticks


def compute_graphical_solution(problem: LPProblemInput) -> GraphicalResponse:
    """Calcule la représentation graphique exacte et l'analyse géométrique pour n = 2."""
    n_vars = len(problem.objective_coefficients)
    if n_vars != 2:
        return GraphicalResponse(
            available=False,
            unavailable_reason=(
                f"Ce problème comporte {n_vars} variables de décision. La méthode graphique classique 2D "
                f"n'est disponible que pour les problèmes à exactement 2 variables de décision ; "
                f"utilisez le solveur numérique du simplexe."
            ),
            status="unavailable",
            status_label_fr="Représentation graphique 2D indisponible",
            optimization_type=problem.optimization_type,
            x_range=[0.0, 10.0],
            y_range=[0.0, 10.0],
            variable_names=problem.variable_names or [f"x{i + 1}" for i in range(n_vars)],
            non_negative=[True, True],
            is_feasible=False,
            is_bounded=True,
            feasible_dimension="empty",
            feasible_polygon_vertices=[],
            extreme_vertices=[],
            optimal_vertices=[],
            optimal_objective_value=None,
            constraint_lines=[],
            non_negativity_lines=[],
            objective_coefficients=[0.0, 0.0],
            optimal_level_line=None,
            sample_level_lines=[],
            z_slider_min=0.0,
            z_slider_max=10.0,
            z_slider_default=0.0,
            gradient_vector=[0.0, 0.0],
            explanation_fr="La représentation graphique 2D requiert exactement 2 variables.",
        )

    var_names = problem.variable_names or ["x1", "x2"]
    restrictions = problem.variable_restrictions or ["non_negative", "non_negative"]
    non_neg = [r == "non_negative" for r in restrictions]
    c1, c2 = float(problem.objective_coefficients[0]), float(problem.objective_coefficients[1])

    # Résolution exacte par notre moteur Simplexe pour cohérence totale
    simplex_res = solve_lp(problem)

    # Construction de la liste complète des demi-plans a1*x1 + a2*x2 <= b
    half_planes: list[HalfPlane2D] = []
    boundary_lines: list[tuple[float, float, float]] = []
    trivial_infeasible = False

    for c in problem.constraints:
        a1, a2, b = float(c.coefficients[0]), float(c.coefficients[1]), float(c.rhs)
        if abs(a1) < 1e-12 and abs(a2) < 1e-12:
            if (c.operator == "<=" and 0.0 > b + problem.epsilon) or (
                c.operator == ">=" and 0.0 < b - problem.epsilon
            ) or (c.operator == "=" and abs(b) > problem.epsilon):
                trivial_infeasible = True
            continue
        boundary_lines.append((a1, a2, b))
        if c.operator == "<=":
            half_planes.append(HalfPlane2D(a1, a2, b))
        elif c.operator == ">=":
            half_planes.append(HalfPlane2D(-a1, -a2, -b))
        else:
            half_planes.append(HalfPlane2D(a1, a2, b))
            half_planes.append(HalfPlane2D(-a1, -a2, -b))

    if non_neg[0]:
        half_planes.append(HalfPlane2D(-1.0, 0.0, 0.0))
        boundary_lines.append((1.0, 0.0, 0.0))
    if non_neg[1]:
        half_planes.append(HalfPlane2D(0.0, -1.0, 0.0))
        boundary_lines.append((0.0, 1.0, 0.0))

    # 1. Calcul exact des sommets extrêmes réalisables (intersections des droites frontières)
    extreme_raw: list[tuple[float, float]] = []
    if not trivial_infeasible:
        for i in range(len(boundary_lines)):
            for j in range(i + 1, len(boundary_lines)):
                pt = _intersect_lines(boundary_lines[i], boundary_lines[j])
                if pt is not None and _satisfies_all(pt[0], pt[1], half_planes, tol=max(problem.epsilon, 1e-8)):
                    extreme_raw.append(pt)
        extreme_raw = _deduplicate_points(extreme_raw, tol=1e-6)

    is_feasible = simplex_res.status not in ("infeasible",) and not trivial_infeasible
    is_bounded = False if not is_feasible else not _check_recession_cone_unbounded(half_planes)

    # 2. Détermination de la fenêtre graphique adaptée [x_min, x_max] × [y_min, y_max]
    xs_ref: list[float] = [p[0] for p in extreme_raw]
    ys_ref: list[float] = [p[1] for p in extreme_raw]
    if non_neg[0]:
        xs_ref.append(0.0)
    if non_neg[1]:
        ys_ref.append(0.0)
    if simplex_res.decision_variables:
        xs_ref.append(simplex_res.decision_variables[var_names[0]])
        ys_ref.append(simplex_res.decision_variables[var_names[1]])

    # Ajouter les intersections raisonnables avec les axes si le polygone a peu de sommets
    intercept_xs: list[float] = []
    intercept_ys: list[float] = []
    for c in problem.constraints:
        a1, a2, b = float(c.coefficients[0]), float(c.coefficients[1]), float(c.rhs)
        if abs(a1) > 1e-12:
            intercept_xs.append(b / a1)
        if abs(a2) > 1e-12:
            intercept_ys.append(b / a2)

    if not xs_ref:
        xs_ref = intercept_xs or [0.0, 10.0]
    if not ys_ref:
        ys_ref = intercept_ys or [0.0, 10.0]

    # Inclure des interceptions proches pour bien voir les droites de contraintes
    max_v_x = max(abs(x) for x in xs_ref) if xs_ref else 10.0
    max_v_y = max(abs(y) for y in ys_ref) if ys_ref else 10.0
    for ix in intercept_xs:
        if abs(ix) <= max(20.0, 3.0 * max_v_x):
            xs_ref.append(ix)
    for iy in intercept_ys:
        if abs(iy) <= max(20.0, 3.0 * max_v_y):
            ys_ref.append(iy)

    raw_x_min, raw_x_max = min(xs_ref), max(xs_ref)
    raw_y_min, raw_y_max = min(ys_ref), max(ys_ref)

    x_span = max(raw_x_max - raw_x_min, 2.0)
    y_span = max(raw_y_max - raw_y_min, 2.0)
    if not is_bounded:
        x_span = max(x_span, 6.0)
        y_span = max(y_span, 6.0)

    x_min = raw_x_min - 0.18 * x_span
    x_max = raw_x_max + 0.22 * x_span
    y_min = raw_y_min - 0.18 * y_span
    y_max = raw_y_max + 0.22 * y_span
    if non_neg[0] and raw_x_min >= -1e-9:
        x_min = -0.10 * (x_max - 0.0)
    if non_neg[1] and raw_y_min >= -1e-9:
        y_min = -0.10 * (y_max - 0.0)

    # 3. Découpage exact du polygone réalisable dans la fenêtre d'affichage
    clipped_pts: list[tuple[float, float]] = []
    if is_feasible:
        poly = [(x_min, y_min), (x_max, y_min), (x_max, y_max), (x_min, y_max)]
        for hp in half_planes:
            poly = _clip_polygon_half_plane(poly, hp, tol=1e-8)
            if not poly:
                break
        clipped_pts = _deduplicate_points(poly, tol=1e-6)

    # Dimension géométrique de la région réalisable
    if not is_feasible or not clipped_pts:
        feasible_dim = "empty"
        clipped_ordered: list[tuple[float, float]] = []
    elif len(clipped_pts) == 1:
        feasible_dim = "point"
        clipped_ordered = clipped_pts
    elif len(clipped_pts) == 2 or _polygon_area(clipped_pts) <= 1e-8:
        feasible_dim = "segment"
        # Garder les deux extrémités du segment
        best_pair = (clipped_pts[0], clipped_pts[-1])
        best_d = -1.0
        for i in range(len(clipped_pts)):
            for j in range(i + 1, len(clipped_pts)):
                d = math.hypot(clipped_pts[i][0] - clipped_pts[j][0], clipped_pts[i][1] - clipped_pts[j][1])
                if d > best_d:
                    best_d = d
                    best_pair = (clipped_pts[i], clipped_pts[j])
        clipped_ordered = [best_pair[0], best_pair[1]]
    else:
        feasible_dim = "polygon"
        clipped_ordered = _sort_ccw(clipped_pts)

    # 4. Points extrêmes et points optimaux
    opt_z = simplex_res.optimal_objective_value
    extreme_vertices: list[Point2D] = []
    optimal_vertices: list[Point2D] = []

    ordered_extreme = _sort_ccw(extreme_raw) if len(extreme_raw) >= 3 else extreme_raw
    for idx, (vx, vy) in enumerate(ordered_extreme):
        z_pt = c1 * vx + c2 * vy
        z_pt = 0.0 if abs(z_pt) < 1e-12 else z_pt
        is_opt = opt_z is not None and abs(z_pt - opt_z) <= 1e-5
        pt_obj = Point2D(
            x1=vx,
            x2=vy,
            label=f"S{idx + 1}",
            objective_value=z_pt,
            is_optimal=is_opt,
        )
        extreme_vertices.append(pt_obj)
        if is_opt:
            optimal_vertices.append(pt_obj)

    # Si l'optimum est unique/multiple mais n'était pas dans extreme_raw (ex. cas limite), l'ajouter
    if simplex_res.decision_variables and not optimal_vertices and opt_z is not None:
        ox = simplex_res.decision_variables[var_names[0]]
        oy = simplex_res.decision_variables[var_names[1]]
        optimal_vertices.append(
            Point2D(x1=ox, x2=oy, label="Optimum", objective_value=opt_z, is_optimal=True)
        )

    poly_vertices = [
        Point2D(
            x1=px,
            x2=py,
            objective_value=0.0 if abs(c1 * px + c2 * py) < 1e-12 else c1 * px + c2 * py,
        )
        for px, py in clipped_ordered
    ]

    # 5. Droites des contraintes et de non-négativité
    span_avg = 0.5 * ((x_max - x_min) + (y_max - y_min))
    constraint_lines: list[ConstraintLine2D] = []
    for idx, c in enumerate(problem.constraints):
        a1, a2, b = float(c.coefficients[0]), float(c.coefficients[1]), float(c.rhs)
        seg = _clip_line_to_box(a1, a2, b, x_min, x_max, y_min, y_max)
        if seg is None:
            continue
        x_coords, y_coords = seg
        expr = f"{format_linear_expr([a1, a2], var_names)} {c.operator} {format_number(b)}"
        if c.operator == "<=":
            forb_dx, forb_dy = a1, a2
        elif c.operator == ">=":
            forb_dx, forb_dy = -a1, -a2
        else:
            forb_dx, forb_dy = 0.0, 0.0
        ticks = _build_forbidden_ticks(x_coords, y_coords, forb_dx, forb_dy, span_avg)
        constraint_lines.append(
            ConstraintLine2D(
                name=c.name or f"C{idx + 1}",
                expression=expr,
                operator=c.operator,
                a1=a1,
                a2=a2,
                b=b,
                x1_coords=x_coords,
                x2_coords=y_coords,
                forbidden_side_segments=ticks,
            )
        )

    non_neg_lines: list[ConstraintLine2D] = []
    if non_neg[0]:
        seg = _clip_line_to_box(1.0, 0.0, 0.0, x_min, x_max, y_min, y_max)
        if seg is not None:
            non_neg_lines.append(
                ConstraintLine2D(
                    name=f"{var_names[0]} ≥ 0",
                    expression=f"{var_names[0]} ≥ 0",
                    operator=">=",
                    a1=1.0,
                    a2=0.0,
                    b=0.0,
                    x1_coords=seg[0],
                    x2_coords=seg[1],
                    forbidden_side_segments=_build_forbidden_ticks(seg[0], seg[1], -1.0, 0.0, span_avg, n_ticks=10),
                )
            )
    if non_neg[1]:
        seg = _clip_line_to_box(0.0, 1.0, 0.0, x_min, x_max, y_min, y_max)
        if seg is not None:
            non_neg_lines.append(
                ConstraintLine2D(
                    name=f"{var_names[1]} ≥ 0",
                    expression=f"{var_names[1]} ≥ 0",
                    operator=">=",
                    a1=0.0,
                    a2=1.0,
                    b=0.0,
                    x1_coords=seg[0],
                    x2_coords=seg[1],
                    forbidden_side_segments=_build_forbidden_ticks(seg[0], seg[1], 0.0, -1.0, span_avg, n_ticks=10),
                )
            )

    # 6. Lignes de niveau de la fonction objectif et bornes du curseur
    corners = [(x_min, y_min), (x_max, y_min), (x_max, y_max), (x_min, y_max)]
    corner_zs = [c1 * px + c2 * py for px, py in corners]
    z_box_min, z_box_max = min(corner_zs), max(corner_zs)
    if opt_z is not None:
        z_slider_min = min(z_box_min, opt_z)
        z_slider_max = max(z_box_max, opt_z)
        z_default = opt_z
    else:
        z_slider_min = z_box_min
        z_slider_max = z_box_max
        z_default = 0.5 * (z_box_min + z_box_max)

    if abs(z_slider_max - z_slider_min) < 1e-9:
        z_slider_min -= 5.0
        z_slider_max += 5.0

    optimal_level_line: ObjectiveLine2D | None = None
    if opt_z is not None and (abs(c1) > 1e-12 or abs(c2) > 1e-12):
        seg = _clip_line_to_box(c1, c2, opt_z, x_min, x_max, y_min, y_max)
        if seg is not None:
            optimal_level_line = ObjectiveLine2D(
                z_value=opt_z,
                x1_coords=seg[0],
                x2_coords=seg[1],
                label=f"z* = {format_number(opt_z)}",
            )

    sample_lines: list[ObjectiveLine2D] = []
    if abs(c1) > 1e-12 or abs(c2) > 1e-12:
        for frac in (0.25, 0.5, 0.75):
            zv = z_slider_min + frac * (z_slider_max - z_slider_min)
            if opt_z is not None and abs(zv - opt_z) < 0.05 * (z_slider_max - z_slider_min):
                continue
            seg = _clip_line_to_box(c1, c2, zv, x_min, x_max, y_min, y_max)
            if seg is not None:
                sample_lines.append(
                    ObjectiveLine2D(
                        z_value=zv,
                        x1_coords=seg[0],
                        x2_coords=seg[1],
                        label=f"z = {format_number(zv)}",
                    )
                )

    # Direction d'amélioration (gradient pour max, -gradient pour min)
    grad = [c1, c2] if problem.optimization_type == "max" else [-c1, -c2]

    # Explication géométrique en français
    if not is_feasible:
        expl_fr = (
            "L'intersection des demi-plans de contraintes est vide : la région réalisable est inexistante. "
            "Aucune solution ne satisfait simultanément toutes les contraintes."
        )
    elif simplex_res.status == "unbounded":
        expl_fr = (
            "La région réalisable est non bornée et la droite de la fonction objectif peut être déplacée "
            "indéfiniment dans le sens d'amélioration tout en restant dans le domaine réalisable."
        )
    elif simplex_res.status == "multiple_optimal":
        expl_fr = (
            f"La droite d'iso-valeur optimale z* = {format_number(opt_z or 0.0)} est parallèle à une arête "
            f"frontière du polytope réalisable. Tous les points du segment reliant les sommets optimaux sont solutions."
        )
    else:
        opt_pt = optimal_vertices[0] if optimal_vertices else None
        pt_txt = (
            f"au sommet ({format_number(opt_pt.x1)}, {format_number(opt_pt.x2)})"
            if opt_pt
            else ""
        )
        bounded_txt = "borné" if is_bounded else "non borné (mais optimum atteint)"
        expl_fr = (
            f"Le domaine réalisable est un ensemble convexe {bounded_txt} comportant "
            f"{len(extreme_vertices)} sommet(s) extrême(s). L'optimum z* = {format_number(opt_z or 0.0)} "
            f"est atteint {pt_txt}."
        )

    return GraphicalResponse(
        available=True,
        unavailable_reason=None,
        status=simplex_res.status,
        status_label_fr=simplex_res.status_label_fr,
        optimization_type=problem.optimization_type,
        x_range=[float(x_min), float(x_max)],
        y_range=[float(y_min), float(y_max)],
        variable_names=var_names,
        non_negative=non_neg,
        is_feasible=is_feasible,
        is_bounded=is_bounded,
        feasible_dimension=feasible_dim,  # type: ignore[arg-type]
        feasible_polygon_vertices=poly_vertices,
        extreme_vertices=extreme_vertices,
        optimal_vertices=optimal_vertices,
        optimal_objective_value=opt_z,
        constraint_lines=constraint_lines,
        non_negativity_lines=non_neg_lines,
        objective_coefficients=[c1, c2],
        optimal_level_line=optimal_level_line,
        sample_level_lines=sample_lines,
        z_slider_min=float(z_slider_min),
        z_slider_max=float(z_slider_max),
        z_slider_default=float(z_default),
        gradient_vector=grad,
        explanation_fr=expl_fr,
    )
