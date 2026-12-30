
from cvss import CVSS3


def get_cvss_score(severity: list) -> dict:
    """
    OSV tarafından gönderilen CVSS 3.x vektörünü
    sayısal puana dönüştürür.
    """

    for item in severity:
        vector = item.get("score", "")

        if not vector.startswith("CVSS:3."):
            continue

        try:
            calculator = CVSS3(vector)
            score = calculator.scores()[0]

            return {
                "cvss_score": score,
                "cvss_version": vector.split("/")[0].replace("CVSS:", ""),
                "cvss_vector": vector,
                "status": "calculated"
            }

        except (ValueError, TypeError):
            continue

    return {
        "cvss_score": None,
        "cvss_version": None,
        "cvss_vector": None,
        "status": "unavailable"
    }


def get_validation_status(context: dict) -> str:
    """
    Etkilenen kullanımların doğrulama durumlarını
    birleştirir. Çelişkili sonuçlarda daha temkinli davranır.
    """

    usages = context.get("affected_usages", [])

    statuses = [
        usage.get("validation_status", "validation_uncertain")
        for usage in usages
        if usage.get("potentially_exposed", False)
    ]

    if not statuses:
        return "not_applicable"

    if "no_validation_detected" in statuses:
        return "no_validation_detected"

    if "weak_validation_detected" in statuses:
        return "weak_validation_detected"

    if "validation_uncertain" in statuses:
        return "validation_uncertain"

    if "strong_validation_detected" in statuses:
        return "strong_validation_detected"

    return "validation_uncertain"


def calculate_risk(context_results: list, vulnerabilities: list) -> dict:
    """
    CVSS teknik ciddiyetini, kod bağlamını ve
    doğrulama işaretlerini birlikte değerlendirir.
    """

    context_scores = {
        "not_found": 35,
        "function_used": 65,
        "potentially_exposed": 85
    }

    validation_adjustments = {
        "no_validation_detected": 5,
        "weak_validation_detected": 0,
        "validation_uncertain": 0,
        "strong_validation_detected": -10,
        "not_applicable": 0
    }

    vulnerability_map = {
        item.get("id"): item
        for item in vulnerabilities
    }

    results = []

    for context in context_results:
        vulnerability_id = context.get("vulnerability_id")

        vulnerability = vulnerability_map.get(
            vulnerability_id, {}
        )

        cvss_data = get_cvss_score(
            vulnerability.get("severity", [])
        )

        context_status = context.get(
            "context_status", "not_found"
        )

        base_context_score = context_scores.get(
            context_status, 35
        )

        validation_status = get_validation_status(context)

        adjustment = validation_adjustments.get(
            validation_status, 0
        )

        context_score = max(
            0,
            min(100, base_context_score + adjustment)
        )

        cvss_score = cvss_data["cvss_score"]

        if cvss_score is not None:
            final_score = round(
                (cvss_score * 10 * 0.7)
                + (context_score * 0.3)
            )
        else:
            final_score = context_score

        if cvss_score is None:
            risk_level = "unrated"
        elif final_score >= 90:
            risk_level = "critical"
        elif final_score >= 70:
            risk_level = "high"
        elif final_score >= 40:
            risk_level = "medium"
        else:
            risk_level = "low"

        results.append({
            "vulnerability_id": vulnerability_id,
            "summary": context.get("summary"),
            "cvss": cvss_data,
            "context_status": context_status,
            "validation_status": validation_status,
            "base_context_score": base_context_score,
            "validation_adjustment": adjustment,
            "context_score": context_score,
            "risk_score": final_score,
            "risk_level": risk_level,
            "evidence": context.get("affected_usages", []),
            "user_input_found": context.get(
                "user_input_found", False
            )
        })

    average_score = (
        round(
            sum(item["risk_score"] for item in results)
            / len(results)
        )
        if results else 0
    )

    return {
        "message": "Risk değerlendirmesi tamamlandı.",
        "evaluated_count": len(results),
        "average_risk_score": average_score,
        "results": results,
        "status": "completed"
    }
