from typing import Any, Dict, List
import networkx as nx


def correlate_entities(
    case_id: str,
    entities: List[Dict[str, Any]],
    other_cases: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    g = nx.Graph()
    relations: List[Dict[str, Any]] = []

    for ent in entities:
        g.add_node(ent["id"], kind="entity", label=ent["normalizedValue"])

    # Co-occurrence
    for i in range(len(entities)):
        for j in range(i + 1, len(entities)):
            a, b = entities[i], entities[j]
            a_fields = {s["field"] for s in a.get("sources", [])}
            b_fields = {s["field"] for s in b.get("sources", [])}
            shared = list(a_fields & b_fields)
            if shared:
                is_acct = {a["type"], b["type"]} == {"upi", "phone"}
                rel_type = "entity-linked-to-account" if is_acct else "co-occurs-in-evidence"
                g.add_edge(a["id"], b["id"], weight=0.85 if is_acct else 0.72)
                relations.append({
                    "id": f"rel-{a['id']}-{b['id']}",
                    "sourceId": a["id"],
                    "targetId": b["id"],
                    "type": rel_type,
                    "weight": 0.85 if is_acct else 0.72,
                    "confidence": 0.85 if is_acct else 0.75,
                    "evidenceRefs": shared,
                    "reason": f"Co-occurs in {shared[0]}",
                })

    # Cross-case matches
    for ent in entities:
        for other in other_cases:
            other_id = other.get("case_id")
            if not other_id or other_id == case_id:
                continue
            for oe in other.get("entities", []):
                if oe.get("type") == ent.get("type") and oe.get("normalizedValue") == ent.get("normalizedValue"):
                    relations.append({
                        "id": f"rel-xcase-{ent['id']}-{other_id}",
                        "sourceId": ent["id"],
                        "targetId": f"case:{other_id}",
                        "type": "same-entity-across-cases",
                        "weight": 0.92,
                        "confidence": 0.90,
                        "evidenceRefs": [other_id],
                        "linkedCaseId": other_id,
                        "reason": f"Shared {ent['type']} ({ent['normalizedValue']}) appears in {other_id}.",
                    })

    return relations
