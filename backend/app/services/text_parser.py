"""Analyseur de problèmes de programmation linéaire à partir de texte (équations ou langage naturel)."""

from __future__ import annotations

import ast
import operator
import re
import unicodedata
from dataclasses import dataclass

from app.models.schemas import (
    ConstraintInput,
    ConstraintOperator,
    LPProblemInput,
    OptimizationType,
    ParseTextResponse,
    VariableRestriction,
)


def _strip_accents(text: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFD", text) if unicodedata.category(ch) != "Mn"
    )


def _normalize_text(text: str) -> str:
    """Normalise les opérateurs Unicode, indices et séparateurs décimaux."""
    replacements = {
        "≤": "<=",
        "⩽": "<=",
        "≥": ">=",
        "⩾": ">=",
        "−": "-",
        "–": "-",
        "—": "-",
        "×": "*",
        "·": "*",
        "₀": "0",
        "₁": "1",
        "₂": "2",
        "₃": "3",
        "₄": "4",
        "₅": "5",
        "₆": "6",
        "₇": "7",
        "₈": "8",
        "₉": "9",
    }
    out = text
    for src, dst in replacements.items():
        out = out.replace(src, dst)
    # Virgule décimale entre deux chiffres -> point
    out = re.sub(r"(?<=\d),(?=\d)", ".", out)
    return out


def _parse_number(token: str) -> float:
    token = token.strip().replace(" ", "")
    if "/" in token:
        num_s, den_s = token.split("/", 1)
        den = float(den_s)
        if den == 0:
            raise ValueError(f"Division par zéro dans '{token}'.")
        return float(num_s) / den
    return float(token)


# ---------------------------------------------------------------------------
# 1. Analyseur d'équations mathématiques (ex: Max Z = 4x1 + 3x2, s.c. ...)
# ---------------------------------------------------------------------------

_TERM_RE = re.compile(
    r"([+-]?)\s*(?:\(?\s*(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)\s*\)?\s*\*?\s*)?([A-Za-z][A-Za-z0-9_]*)"
)

_CONSTRAINT_OP_RE = re.compile(r"(<=|>=|=)")


def _parse_linear_expression(expr: str) -> tuple[dict[str, float], float]:
    """Extrait {var_name: coef} et une éventuelle constante isolée d'une expression linéaire."""
    expr = expr.strip()
    if not expr:
        return {}, 0.0

    coefs: dict[str, float] = {}
    covered: list[tuple[int, int]] = []

    for m in _TERM_RE.finditer(expr):
        sign_str, num_str, var_name = m.groups()
        # Ignorer mots-clés parasites si collés
        val = _parse_number(num_str) if num_str else 1.0
        if sign_str == "-":
            val = -val
        coefs[var_name] = coefs.get(var_name, 0.0) + val
        covered.append(m.span())

    # Vérifier s'il reste des constantes numériques hors termes
    rem_chars = list(expr)
    for start, end in covered:
        for i in range(start, end):
            rem_chars[i] = " "
    rem = "".join(rem_chars).strip()
    const_val = 0.0
    if rem:
        for cm in re.finditer(r"([+-]?\s*\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)", rem):
            const_val += _parse_number(cm.group(1))
    return coefs, const_val


def _is_non_negativity_line(line: str) -> tuple[bool, list[str]]:
    """Détecte une ligne du type 'x1, x2 >= 0' ou 'x1 >= 0, x2 >= 0'."""
    low = _strip_accents(line.lower()).strip().rstrip(".,;")
    # Cas: "x1, x2 >= 0" ou "x1,x2>=0"
    m = re.match(r"^([a-z][a-z0-9_]*(?:\s*,\s*[a-z][a-z0-9_]*)*)\s*>=\s*0$", low)
    if m:
        vars_found = [v.strip() for v in m.group(1).split(",") if v.strip()]
        return True, vars_found

    # Cas: "x1 >= 0, x2 >= 0"
    parts = [p.strip() for p in re.split(r"[,;]", low) if p.strip()]
    if parts and all(re.match(r"^[a-z][a-z0-9_]*\s*>=\s*0$", p) for p in parts):
        vars_found = [re.match(r"^([a-z][a-z0-9_]*)", p).group(1) for p in parts]  # type: ignore[union-attr]
        return True, vars_found

    return False, []


def _is_unrestricted_line(line: str) -> list[str]:
    """Détecte les variables libres (unrestricted / libre / dans R)."""
    low = _strip_accents(line.lower()).strip().rstrip(".,;")
    m = re.match(
        r"^([a-z][a-z0-9_]*(?:\s*,\s*[a-z][a-z0-9_]*)*)\s+(?:libre|libres|unrestricted|free|dans r|in r|quelconque|quelconques)$",
        low,
    )
    if m:
        return [v.strip() for v in m.group(1).split(",") if v.strip()]
    return []


def _try_parse_equations(text: str) -> ParseTextResponse | None:
    norm = _normalize_text(text)
    # Séparer par lignes ou ';'
    raw_lines = [ln.strip() for ln in re.split(r"[\r\n;]+", norm) if ln.strip()]
    if len(raw_lines) < 2:
        return None

    # Vérifier la présence d'au moins un opérateur de contrainte <=, >=, =
    has_constraint_op = any(_CONSTRAINT_OP_RE.search(ln) for ln in raw_lines[1:])
    if not has_constraint_op:
        return None

    # Ligne 1 (ou premières lignes avant s.c.) : fonction objectif
    opt_type: OptimizationType | None = None
    obj_coefs: dict[str, float] = {}
    constraint_start_idx = 0

    for idx, ln in enumerate(raw_lines):
        low = _strip_accents(ln.lower())
        if re.search(r"\b(max|maximiser|maximize)\b", low):
            opt_type = "max"
        elif re.search(r"\b(min|minimiser|minimize)\b", low):
            opt_type = "min"
        else:
            continue

        # Extraire l'expression après '=' ou après le mot-clé max/min
        expr_part = ln
        if "=" in expr_part and not re.search(r"(<=|>=)", expr_part):
            expr_part = expr_part.split("=", 1)[1]
        else:
            expr_part = re.sub(
                r"^(?:max(?:imiser|imize)?|min(?:imiser|imize)?)\s*(?:[a-zA-Z]\w*\s*=?)?\s*:?",
                "",
                expr_part,
                flags=re.IGNORECASE,
            )
        obj_coefs, _ = _parse_linear_expression(expr_part)
        constraint_start_idx = idx + 1
        break

    if opt_type is None or not obj_coefs:
        return None

    raw_constraints: list[tuple[dict[str, float], ConstraintOperator, float, str | None]] = []
    unrestricted_vars: set[str] = set()
    all_vars_order: list[str] = list(obj_coefs.keys())

    def _register_var(v: str) -> None:
        if v not in all_vars_order:
            all_vars_order.append(v)

    for ln in raw_lines[constraint_start_idx:]:
        low = _strip_accents(ln.lower()).strip()
        # Ignorer les séparateurs "s.c.", "sous contraintes :", "subject to", etc.
        if re.match(
            r"^(?:s\.?\s*c\.?|s\.?\s*t\.?|t\.?\s*q\.?|sous\s+(?:les\s+)?contraintes?|subject\s+to|avec)\s*:?$",
            low,
        ):
            continue
        # Enlever préfixe "s.c. :" en début de ligne si suivi d'une contrainte
        cleaned_ln = re.sub(
            r"^(?:s\.?\s*c\.?|s\.?\s*t\.?|sous\s+(?:les\s+)?contraintes?|subject\s+to)\s*:?\s*",
            "",
            ln,
            flags=re.IGNORECASE,
        ).strip()
        if not cleaned_ln:
            continue

        is_nn, nn_vars = _is_non_negativity_line(cleaned_ln)
        if is_nn:
            for v in nn_vars:
                _register_var(v)
            continue

        unr = _is_unrestricted_line(cleaned_ln)
        if unr:
            for v in unr:
                _register_var(v)
                unrestricted_vars.add(v)
            continue

        # Enlever un éventuel label de contrainte : "C1: ..." ou "1) ..."
        c_name: str | None = None
        label_m = re.match(r"^([A-Za-z][A-Za-z0-9_ ]{0,20}|C\d+|\d+\))\s*[:)]\s*(.+)$", cleaned_ln)
        if label_m and _CONSTRAINT_OP_RE.search(label_m.group(2)):
            c_name = label_m.group(1).rstrip(")").strip()
            cleaned_ln = label_m.group(2).strip()

        op_m = _CONSTRAINT_OP_RE.search(cleaned_ln)
        if not op_m:
            continue

        op: ConstraintOperator = op_m.group(1)  # type: ignore[assignment]
        lhs_str = cleaned_ln[: op_m.start()].strip()
        rhs_str = cleaned_ln[op_m.end() :].strip()

        lhs_coefs, lhs_const = _parse_linear_expression(lhs_str)
        rhs_coefs, rhs_const = _parse_linear_expression(rhs_str)

        # Déplacer variables du RHS vers LHS, constantes du LHS vers RHS
        merged: dict[str, float] = dict(lhs_coefs)
        for v, c in rhs_coefs.items():
            merged[v] = merged.get(v, 0.0) - c
        rhs_val = rhs_const - lhs_const

        if not merged:
            continue

        for v in merged:
            _register_var(v)
        raw_constraints.append((merged, op, rhs_val, c_name))

    if not raw_constraints or not all_vars_order:
        return None

    n_vars = len(all_vars_order)
    if n_vars > 1000:
        raise ValueError("Le nombre de variables détectées dépasse la limite de 1000.")

    var_index = {name: i for i, name in enumerate(all_vars_order)}
    obj_vec = [obj_coefs.get(name, 0.0) for name in all_vars_order]
    restrictions: list[VariableRestriction] = [
        "unrestricted" if name in unrestricted_vars else "non_negative"
        for name in all_vars_order
    ]

    constraints: list[ConstraintInput] = []
    for idx, (c_map, op, rhs_val, c_name) in enumerate(raw_constraints, start=1):
        row = [0.0] * n_vars
        for v, val in c_map.items():
            row[var_index[v]] = val
        constraints.append(
            ConstraintInput(
                coefficients=row,
                operator=op,
                rhs=rhs_val,
                name=c_name or f"C{idx}",
            )
        )

    problem = LPProblemInput(
        optimization_type=opt_type,
        objective_coefficients=obj_vec,
        constraints=constraints,
        variable_restrictions=restrictions,
        variable_names=all_vars_order,
    )
    sense_lbl = "Maximisation" if opt_type == "max" else "Minimisation"
    summary = (
        f"Mode équations détecté : {sense_lbl} avec {n_vars} variable(s) "
        f"({', '.join(all_vars_order[:6])}{'...' if n_vars > 6 else ''}) "
        f"et {len(constraints)} contrainte(s)."
    )
    return ParseTextResponse(
        problem=problem,
        detected_mode="equations",
        summary_fr=summary,
        warnings=[],
    )


# ---------------------------------------------------------------------------
# 2. Analyseur de texte en langage naturel (problèmes rédactionnels FR/EN)
# ---------------------------------------------------------------------------

@dataclass
class _EntityInfo:
    name: str
    var_name: str
    aliases: list[str]
    obj_coef: float | None = None


def _singularize(word: str) -> str:
    w = _strip_accents(word.lower()).strip()
    if len(w) > 3 and w.endswith(("aux", "eux")):
        return w[:-1]
    if len(w) > 2 and w.endswith(("s", "x")):
        return w[:-1]
    return w


def _clean_var_identifier(name: str, fallback: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_]", "", _strip_accents(name))
    if not cleaned or cleaned[0].isdigit():
        return fallback
    return cleaned[:16]


def _detect_objective_type(norm_low: str) -> OptimizationType:
    min_kw = (
        "minimis",
        "minimiz",
        "cout",
        "cost",
        "depense",
        "au moindre",
        "minimale",
        "minimum",
    )
    max_kw = (
        "maximis",
        "maximiz",
        "profit",
        "benefice",
        "gain",
        "revenu",
        "marge",
        "rapporte",
        "chiffre d'affaires",
    )
    min_score = sum(1 for kw in min_kw if kw in norm_low)
    max_score = sum(1 for kw in max_kw if kw in norm_low)
    return "min" if min_score > max_score else "max"


def _extract_entities_from_text(text: str) -> list[_EntityInfo]:
    """Identifie les variables / produits cités dans l'énoncé."""
    norm = _normalize_text(text)
    entities: list[_EntityInfo] = []
    seen_vars: set[str] = set()

    def _add_entity(raw_label: str, var_hint: str | None = None) -> None:
        sing = _singularize(raw_label)
        if not sing or sing in {"produit", "produits", "unite", "unites", "total", "heure", "heures"}:
            return
        vname = var_hint or _clean_var_identifier(sing, f"x{len(entities) + 1}")
        if vname in seen_vars:
            return
        seen_vars.add(vname)
        aliases = list({raw_label.lower().strip(), sing, sing + "s", vname.lower()})
        entities.append(_EntityInfo(name=sing, var_name=vname, aliases=aliases))

    # 1) Mentions explicites de variables entre parenthèses: "tables (x1) et chaises (x2)"
    for m in re.finditer(r"\b([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]{1,20})\s*\(\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\)", norm):
        _add_entity(m.group(1), m.group(2))

    # 2) "fabrique/produit/vend des X et des Y" ou "modèles A et B"
    if not entities:
        prod_patterns = [
            r"(?:fabrique|produit|confectionne|assemble|vend|realise|produces|makes|sells)\s+(?:deux\s+(?:types\s+de\s+)?(?:produits|modeles|articles)\s*[:\-]?\s*)?(?:des\s+|de\s+la\s+|du\s+)?([A-Za-zÀ-ÿ0-9_-]+)(?:\s*,\s*(?:des\s+)?([A-Za-zÀ-ÿ0-9_-]+))*\s+(?:et|and)\s+(?:des\s+|de\s+la\s+|du\s+)?([A-Za-zÀ-ÿ0-9_-]+)",
            r"(?:produits?|modeles?|articles?|products?|items?)\s+([A-Za-z0-9_]+)\s+(?:et|and)\s+([A-Za-z0-9_]+)",
        ]
        for pat in prod_patterns:
            m = re.search(pat, norm, re.IGNORECASE)
            if m:
                for grp in m.groups():
                    if grp and grp.lower() not in {"deux", "trois", "types", "produits", "modeles"}:
                        _add_entity(grp)
                if entities:
                    break

    # 3) Fallback: chercher "chaque <nom> rapporte/coute/necessite"
    if not entities:
        for m in re.finditer(
            r"(?:chaque|une?|each|every)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]{1,20})\s+(?:rapporte|genere|coute|necessite|demande|requiert|requires|costs|yields|brings)",
            norm,
            re.IGNORECASE,
        ):
            _add_entity(m.group(1))

    # 4) Fallback ultime: x1, x2, ...
    if not entities:
        for m in re.finditer(r"\b(x\d+)\b", norm, re.IGNORECASE):
            _add_entity(m.group(1), m.group(1).lower())

    return entities


def _match_entity_in_fragment(frag_low: str, entities: list[_EntityInfo]) -> _EntityInfo | None:
    for ent in entities:
        for alias in ent.aliases:
            if re.search(rf"\b{re.escape(_strip_accents(alias))}\b", frag_low):
                return ent
    return None


def _try_parse_natural_language(text: str) -> ParseTextResponse:
    norm = _normalize_text(text)
    norm_low = _strip_accents(norm.lower())
    opt_type = _detect_objective_type(norm_low)
    entities = _extract_entities_from_text(norm)
    warnings: list[str] = []

    if not entities:
        raise ValueError(
            "Impossible d'identifier les variables dans votre texte. "
            "Essayez d'écrire soit les équations (ex: 'Max Z = 4x1 + 3x2', 'x1 + x2 <= 40'), "
            "soit un énoncé précisant les produits (ex: 'Un atelier fabrique des tables et des chaises...')."
        )

    sentences = [s.strip() for s in re.split(r"[.!?\n]+", norm) if s.strip()]

    # --- A. Extraire les coefficients de la fonction objectif ---
    obj_keywords = ("rapporte", "profit", "benefice", "gain", "revenu", "marge", "cout", "cost", "coute", "prix", "yield", "maximis", "minimis")
    for sent in sentences:
        s_low = _strip_accents(sent.lower())
        if not any(kw in s_low for kw in obj_keywords):
            continue
        # Découper par clauses ('et', ',', ';') pour associer nombre <-> entité
        clauses = re.split(r"\b(?:et|and)\b|[,;]", s_low)
        for cl in clauses:
            ent = _match_entity_in_fragment(cl, entities)
            nums = re.findall(r"(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)", cl)
            if ent and nums and ent.obj_coef is None:
                ent.obj_coef = _parse_number(nums[-1])

        # Cas "avec des profits respectifs de 40 et 30" (sans répéter le nom dans chaque clause)
        if any(e.obj_coef is None for e in entities):
            all_nums = [_parse_number(n) for n in re.findall(r"(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)", s_low)]
            if len(all_nums) == len(entities):
                for ent, val in zip(entities, all_nums):
                    if ent.obj_coef is None:
                        ent.obj_coef = val

    for ent in entities:
        if ent.obj_coef is None:
            ent.obj_coef = 1.0
            warnings.append(
                f"Coefficient objectif non trouvé pour '{ent.name}' : valeur par défaut 1 attribuée (modifiable ci-dessous)."
            )

    # --- B. Extraire les contraintes ---
    # 1) Stockage des usages par ressource (ex: "2h de coupe") et des capacités ("on dispose de 40h de coupe")
    resource_usage: dict[str, dict[str, float]] = {}
    resource_caps: dict[str, tuple[float, ConstraintOperator]] = {}
    constraints: list[ConstraintInput] = []

    usage_verb_re = re.compile(
        r"(?:necessite|demande|requiert|consomme|utilise|prend|requires|needs|uses)"
    )
    cap_verb_re = re.compile(
        r"(?:dispose\s+de|disponible|capacite|stock|limite|maximum|au\s+plus|ne\s+doit\s+pas\s+depasser|available|at\s+most|max)"
    )
    min_bound_re = re.compile(
        r"(?:au\s+moins|minimum|minimal|at\s+least|>=)\s*(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)"
    )
    max_bound_re = re.compile(
        r"(?:au\s+plus|au\s+maximum|maximum|pas\s+plus\s+de|ne\s+doit\s+pas\s+depasser|at\s+most|<=)\s*(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)"
    )
    eq_bound_re = re.compile(
        r"(?:exactement|egal\s+a|exactly)\s*(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)"
    )

    n_vars = len(entities)
    var_to_idx = {e.var_name: i for i, e in enumerate(entities)}

    for sent in sentences:
        s_low = _strip_accents(sent.lower())

        # Cas 1 : Contrainte sur un produit individuel ou total ("au moins 5 tables", "total <= 50")
        matched_ent = _match_entity_in_fragment(s_low, entities)
        is_total = any(k in s_low for k in ("total", "totale", "ensemble", "au total"))
        if not usage_verb_re.search(s_low) and not cap_verb_re.search(s_low):
            for pat, op in ((min_bound_re, ">="), (max_bound_re, "<="), (eq_bound_re, "=")):
                bm = pat.search(s_low)
                if bm:
                    rhs_val = _parse_number(bm.group(1))
                    if is_total:
                        constraints.append(
                            ConstraintInput(
                                coefficients=[1.0] * n_vars,
                                operator=op,  # type: ignore[arg-type]
                                rhs=rhs_val,
                                name="Total",
                            )
                        )
                    elif matched_ent:
                        row = [0.0] * n_vars
                        row[var_to_idx[matched_ent.var_name]] = 1.0
                        constraints.append(
                            ConstraintInput(
                                coefficients=row,
                                operator=op,  # type: ignore[arg-type]
                                rhs=rhs_val,
                                name=f"Borne {matched_ent.name}",
                            )
                        )
                    break

        # Cas 2 : Consommation d'une entité sur une ou plusieurs ressources
        if usage_verb_re.search(s_low) and matched_ent:
            # Chercher paires "<nombre> [unité] de/d'/of <ressource>"
            for rm in re.finditer(
                r"(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)\s*(?:[a-zA-Z]+\s+)?(?:(?:de|of)\s+|d'\s*)([a-z][a-z0-9_-]{2,25})",
                s_low,
            ):
                coef = _parse_number(rm.group(1))
                res_name = _singularize(rm.group(2))
                resource_usage.setdefault(res_name, {})[matched_ent.var_name] = coef

        # Cas 3 : Capacité disponible sur une ou plusieurs ressources
        if cap_verb_re.search(s_low):
            for rm in re.finditer(
                r"(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)\s*(?:[a-zA-Z]+\s+)?(?:(?:de|of)\s+|d'\s*)([a-z][a-z0-9_-]{2,25})",
                s_low,
            ):
                cap_val = _parse_number(rm.group(1))
                res_name = _singularize(rm.group(2))
                op_res: ConstraintOperator = ">=" if ("au moins" in s_low or "at least" in s_low) else "<="
                resource_caps[res_name] = (cap_val, op_res)

    # Construire les contraintes issues des ressources appariées
    for res_name, usages in resource_usage.items():
        if res_name in resource_caps:
            cap_val, op_res = resource_caps[res_name]
            row = [usages.get(e.var_name, 0.0) for e in entities]
            if any(v != 0.0 for v in row):
                constraints.append(
                    ConstraintInput(
                        coefficients=row,
                        operator=op_res,
                        rhs=cap_val,
                        name=res_name.capitalize(),
                    )
                )

    if not constraints:
        raise ValueError(
            "Les variables ont été détectées, mais aucune contrainte chiffrée n'a pu être extraite. "
            "Précisez par exemple : 'Une table nécessite 2h de coupe... On dispose de 40h de coupe.' "
            "ou écrivez les contraintes sous forme d'inéquations (ex: '2x1 + x2 <= 40')."
        )

    var_names = [e.var_name for e in entities]
    obj_vec = [float(e.obj_coef or 1.0) for e in entities]
    problem = LPProblemInput(
        optimization_type=opt_type,
        objective_coefficients=obj_vec,
        constraints=constraints,
        variable_restrictions=["non_negative"] * n_vars,
        variable_names=var_names,
    )
    sense_lbl = "Maximisation" if opt_type == "max" else "Minimisation"
    summary = (
        f"Énoncé textuel analysé : {sense_lbl} sur {n_vars} variable(s) "
        f"({', '.join(var_names)}) et {len(constraints)} contrainte(s) extraite(s)."
    )
    return ParseTextResponse(
        problem=problem,
        detected_mode="natural_language",
        summary_fr=summary,
        warnings=warnings,
    )


# ---------------------------------------------------------------------------
# 2. Analyseur paramétrique / indexé (ex: X1..X100, j = 1..50, Pi = ..., A(j,i) = ...)
# ---------------------------------------------------------------------------

_SAFE_BINOPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}
_SAFE_UNARYOPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def _preprocess_arith_expr(expr: str) -> str:
    s = expr.strip()
    s = re.sub(r"\bmod\b", "%", s, flags=re.IGNORECASE)
    # Multiplication implicite: 7i -> 7*i, 3(i+1) -> 3*(i+1), )i -> )*i
    s = re.sub(r"(\d)\s*([A-Za-z(])", r"\1*\2", s)
    s = re.sub(r"(\))\s*([A-Za-z0-9(])", r"\1*\2", s)
    return s


def _eval_ast_node(node: ast.AST, env: dict[str, float]) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast_node(node.body, env)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id in env:
            return float(env[node.id])
        raise ValueError(f"Symbole inconnu dans l'expression paramétrique : {node.id}")
    if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_UNARYOPS:
        return _SAFE_UNARYOPS[type(node.op)](_eval_ast_node(node.operand, env))
    if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_BINOPS:
        left = _eval_ast_node(node.left, env)
        right = _eval_ast_node(node.right, env)
        return _SAFE_BINOPS[type(node.op)](left, right)
    raise ValueError("Expression arithmétique non supportée.")


def _safe_eval_arith(expr: str, env: dict[str, float]) -> float:
    cleaned = _preprocess_arith_expr(expr)
    tree = ast.parse(cleaned, mode="eval")
    return _eval_ast_node(tree, env)


def _try_parse_parametric_spec(text: str) -> ParseTextResponse | None:
    """Détecte et développe un énoncé paramétrique / indexé (N variables, M contraintes)."""
    norm = _normalize_text(text)
    norm_no_acc = _strip_accents(norm)
    low = norm_no_acc.lower()

    # Vérifier les marqueurs d'un problème paramétrique/indexé
    has_var_range = bool(
        re.search(r"\b([a-zA-Z])\s*1\s*,\s*\1\s*2(?:\s*,\s*\1\s*3)?\s*,\s*(?:\.\.\.|…)\s*,\s*\1\s*(\d+)", norm)
    )
    has_indexed_formula = bool(
        re.search(r"\b[AP]\s*\(?\s*j\s*,\s*i\s*\)?\s*=|\b[Pp]_?i\s*=|\b[Bb]_?j\s*=|\bmod\b", norm_no_acc, re.IGNORECASE)
    )
    has_j_loop = bool(
        re.search(r"j\s+(?:allant\s+)?de\s+1\s+a\s+(\d+)|j\s*=\s*1\s*(?:,|a|\.\.)\s*.*?(\d+)", low)
    )
    if not (has_var_range or has_indexed_formula or has_j_loop):
        return None

    # 1. Nombre de variables N et préfixe
    var_prefix = "X"
    n_vars: int | None = None
    m_vrange = re.search(
        r"\b([a-zA-Z])\s*1\s*,\s*\1\s*2(?:\s*,\s*\1\s*3)?\s*,\s*(?:\.\.\.|…)\s*,\s*\1\s*(\d+)",
        norm,
    )
    if m_vrange:
        var_prefix = m_vrange.group(1)
        n_vars = int(m_vrange.group(2))
    else:
        m_n = re.search(r"\b(\d+)\s+variables?(?:\s+de\s+decision)?\b|\b(\d+)\s+produits?\b", low)
        if m_n:
            n_vars = int(m_n.group(1) or m_n.group(2))

    if n_vars is None or n_vars < 2 or n_vars > 1000:
        return None

    # 2. Nombre de contraintes M
    n_cons: int | None = None
    m_c = re.search(r"\b(\d+)\s+contraintes?\b", low)
    if m_c:
        n_cons = int(m_c.group(1))
    else:
        m_j = re.search(r"j\s+(?:allant\s+)?de\s+1\s+a\s+(\d+)|j\s*=\s*1\s*,\s*2\s*,\s*(?:\.\.\.|…)\s*,\s*(\d+)", low)
        if m_j:
            n_cons = int(m_j.group(1) or m_j.group(2))
    if n_cons is None or n_cons < 1 or n_cons > 500:
        return None

    opt_type = _detect_objective_type(low)

    # 3. Fonction objectif (Pi = ... ou série Z = c1*X1 + c2*X2 + ... + cN*XN)
    obj_coefs: list[float] | None = None
    m_pi = re.search(r"(?:^|[\n:;])\s*[Pp]_?i\s*=\s*([^\n.;]+)", norm_no_acc)
    if m_pi:
        expr_pi = m_pi.group(1).strip()
        obj_coefs = [_safe_eval_arith(expr_pi, {"i": float(i), "n": float(n_vars)}) for i in range(1, n_vars + 1)]
    else:
        m_z = re.search(
            r"Z\s*=\s*(?:(\d+(?:\.\d+)?)\s*\*?\s*)?[a-zA-Z]1\s*\+\s*(\d+(?:\.\d+)?)\s*\*?\s*[a-zA-Z]2(?:\s*\+\s*(\d+(?:\.\d+)?)\s*\*?\s*[a-zA-Z]3)?(?:\s*\+[^.\n]+?)?\s*\+\s*(?:\.\.\.|…)",
            norm,
            re.IGNORECASE,
        )
        if m_z:
            c1 = float(m_z.group(1)) if m_z.group(1) else 1.0
            c2 = float(m_z.group(2))
            step = c2 - c1
            obj_coefs = [c1 + (i - 1) * step for i in range(1, n_vars + 1)]

    if obj_coefs is None:
        return None

    # 4. Contraintes paramétriques (j = 1..M)
    constraints: list[ConstraintInput] = []

    # 4a) Forme matricielle A(j,i) = ... et Bj = ...
    m_aji = re.search(r"A\s*\(\s*j\s*,\s*i\s*\)\s*=\s*([^\n.;]+)", norm_no_acc, re.IGNORECASE)
    m_bj = re.search(r"B_?j\s*=\s*([^\n.;]+)", norm_no_acc, re.IGNORECASE)

    if m_aji and m_bj:
        expr_a = m_aji.group(1).strip()
        expr_b = m_bj.group(1).strip()
        op_mat: ConstraintOperator = "<="
        if re.search(r">=\s*Bj|superieur\s+ou\s+egal", low):
            op_mat = ">="
        elif re.search(r"=\s*Bj", low) and "<=" not in low and "inferieur" not in low:
            op_mat = "="

        for j in range(1, n_cons + 1):
            row = [
                _safe_eval_arith(expr_a, {"i": float(i), "j": float(j), "n": float(n_vars), "m": float(n_cons)})
                for i in range(1, n_vars + 1)
            ]
            rhs_val = _safe_eval_arith(expr_b, {"j": float(j), "n": float(n_vars), "m": float(n_cons)})
            constraints.append(ConstraintInput(coefficients=row, operator=op_mat, rhs=rhs_val, name=f"C{j}"))
    else:
        # 4b) Forme règle uniforme + termes spéciaux :
        # ex: "X1 + X2 + ... + X100 + Xj + X(j+50) <= 100 + j"
        # ou "Xj possède un coefficient égal à 2", "X(j+50) possède un coefficient égal à 2", "autres variables ... 1"
        m_rule = re.search(
            r"[a-zA-Z]1\s*\+\s*[a-zA-Z]2\s*\+\s*(?:\.\.\.|…)[^\n<=≥>=]+(<=|>=|=)\s*([^\n.;]+)",
            norm,
        )
        base_coef = 1.0
        m_other = re.search(
            r"autres?\s+variables?\s+(?:possedent|ont)\s+un\s+coefficient\s+(?:egal\s+a|de)\s*([+-]?\d+(?:\.\d+)?)",
            low,
        )
        if m_other:
            base_coef = float(m_other.group(1))

        # Chercher les termes Xj et X(j+offset)
        xj_coef: float | None = None
        m_xj_txt = re.search(
            r"\b[a-zA-Z]_?j\b\s+(?:possede|a)\s+un\s+coefficient\s+(?:egal\s+a|de)\s*([+-]?\d+(?:\.\d+)?)",
            low,
        )
        if m_xj_txt:
            xj_coef = float(m_xj_txt.group(1))

        offset_coefs: list[tuple[int, float]] = []
        for m_off in re.finditer(
            r"\b[a-zA-Z]_?\(\s*j\s*\+\s*(\d+)\s*\)\s+(?:possede|a)\s+un\s+coefficient\s+(?:egal\s+a|de)\s*([+-]?\d+(?:\.\d+)?)",
            low,
        ):
            offset_coefs.append((int(m_off.group(1)), float(m_off.group(2))))

        rhs_expr: str | None = None
        op_rule: ConstraintOperator = "<="
        if m_rule:
            op_rule = m_rule.group(1)  # type: ignore[assignment]
            rhs_expr = m_rule.group(2).strip()
            rule_line = m_rule.group(0)
            if xj_coef is None and re.search(r"\+\s*[a-zA-Z]_?j\b", rule_line):
                xj_coef = base_coef + 1.0
            if not offset_coefs:
                for m_off2 in re.finditer(r"\+\s*[a-zA-Z]_?\(\s*j\s*\+\s*(\d+)\s*\)", rule_line):
                    offset_coefs.append((int(m_off2.group(1)), base_coef + 1.0))

        if rhs_expr is None:
            return None

        for j in range(1, n_cons + 1):
            row = [base_coef] * n_vars
            if xj_coef is not None and 1 <= j <= n_vars:
                row[j - 1] = xj_coef
            for off, val in offset_coefs:
                idx_var = j + off
                if 1 <= idx_var <= n_vars:
                    row[idx_var - 1] = val
            rhs_val = _safe_eval_arith(rhs_expr, {"j": float(j), "n": float(n_vars), "m": float(n_cons)})
            constraints.append(ConstraintInput(coefficients=row, operator=op_rule, rhs=rhs_val, name=f"C{j}"))

    if not constraints:
        return None

    var_names = [f"{var_prefix}{i}" for i in range(1, n_vars + 1)]
    problem = LPProblemInput(
        optimization_type=opt_type,
        objective_coefficients=obj_coefs,
        constraints=constraints,
        variable_restrictions=["non_negative"] * n_vars,
        variable_names=var_names,
    )
    sense_lbl = "Maximisation" if opt_type == "max" else "Minimisation"
    summary = (
        f"Modèle paramétrique généré : {sense_lbl} avec {n_vars} variables "
        f"({var_names[0]}…{var_names[-1]}) et {len(constraints)} contraintes (C1…C{len(constraints)})."
    )
    return ParseTextResponse(
        problem=problem,
        detected_mode="natural_language",
        summary_fr=summary,
        warnings=[],
    )


def parse_linear_problem_text(text: str) -> ParseTextResponse:
    """Convertit un problème linéaire donné en texte (équations, paramétrique ou énoncé) en LPProblemInput."""
    cleaned = text.strip()
    if len(cleaned) < 5:
        raise ValueError("Le texte fourni est trop court pour contenir un problème linéaire.")

    param_result = _try_parse_parametric_spec(cleaned)
    if param_result is not None:
        return param_result

    eq_result = _try_parse_equations(cleaned)
    if eq_result is not None:
        return eq_result

    return _try_parse_natural_language(cleaned)
