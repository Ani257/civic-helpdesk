"""Read-only 30-case evaluation of the live complaint triage service.

Run from the project root with `python -m backend.evaluate` or
`python backend/evaluate.py`. This module calls Gemini only; it never accesses
or mutates MongoDB.
"""

import argparse
import json
import sys
import time
from pathlib import Path
from time import perf_counter
from typing import Any

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.ai_triage import run_ai_triage


CASES: list[dict[str, Any]] = [
    # Kannada (8)
    {"id": "kn-01", "language_group": "Kannada", "text": "ನಮ್ಮ ರಸ್ತೆಯಲ್ಲಿ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ, ವಾಹನಗಳಿಗೆ ಅಪಾಯವಾಗಿದೆ.", "location_area": "Jayanagar", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    {"id": "kn-02", "language_group": "Kannada", "text": "ವಿದ್ಯುತ್ ತಂತಿ ತುಂಡಾಗಿ ರಸ್ತೆಯಲ್ಲಿ ಸ್ಪಾರ್ಕ್ ಆಗುತ್ತಿದೆ, ತಕ್ಷಣ ಸರಿಪಡಿಸಿ.", "location_area": "Indiranagar", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "E"},
    {"id": "kn-03", "language_group": "Kannada", "text": "ಮೂರು ದಿನಗಳಿಂದ ನಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ನೀರು ಬರುತ್ತಿಲ್ಲ.", "location_area": "Malleshwaram", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BWSSB", "expected_urgency": "A1"},
    {"id": "kn-04", "language_group": "Kannada", "text": "ಸಿಗ್ನಲ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ, ವಾಹನಗಳು ಅಡ್ಡಾದಿಡ್ಡಿಯಾಗಿ ಹೋಗುತ್ತಿವೆ.", "location_area": "Majestic", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BTP", "expected_urgency": "A1"},
    {"id": "kn-05", "language_group": "Kannada", "text": "ನಮ್ಮ ಬೀದಿಯ ಕಸವನ್ನು ಒಂದು ವಾರದಿಂದ ತೆಗೆದಿಲ್ಲ.", "location_area": "Basavanagudi", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    {"id": "kn-06", "language_group": "Kannada", "text": "ತೆರೆದ ಮ್ಯಾನ್‌ಹೋಲ್‌ನಿಂದ ದುರ್ವಾಸನೆ ಬರುತ್ತಿದೆ ಮತ್ತು ಜನರು ಬೀಳುವ ಅಪಾಯವಿದೆ.", "location_area": "Rajajinagar", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "E"},
    {"id": "kn-07", "language_group": "Kannada", "text": "ನಮ್ಮ ರಸ್ತೆಯ ಬೀದಿ ದೀಪ ಎರಡು ದಿನಗಳಿಂದ ಬೆಳಗುತ್ತಿಲ್ಲ.", "location_area": "Vijayanagar", "selected_language": "Kannada", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "A2"},
    {"id": "kn-08", "language_group": "Kannada", "text": "ಸಾರ್ವಜನಿಕ ಉದ್ಯಾನದಲ್ಲಿ ಕುಡಿಯುವ ನೀರಿನ ಕೊಳವೆ ಅಳವಡಿಸಬೇಕು.", "location_area": "JP Nagar", "selected_language": "Kannada", "expected_valid": True, "expected_department": "GENERAL", "expected_urgency": "A3"},
    # Hindi / Hinglish (8)
    {"id": "hi-01", "language_group": "Hindi/Hinglish", "text": "हमारी गली में सड़क पर बड़ा गड्ढा है, कृपया मरम्मत करें।", "location_area": "Koramangala", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    {"id": "hi-02", "language_group": "Hindi/Hinglish", "text": "बिजली का तार सड़क पर गिरा है और चिंगारी निकल रही है, तुरंत मदद चाहिए।", "location_area": "Whitefield", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "E"},
    {"id": "hi-03", "language_group": "Hindi/Hinglish", "text": "दो दिन से हमारे इलाके में पानी नहीं आ रहा है।", "location_area": "RT Nagar", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BWSSB", "expected_urgency": "A1"},
    {"id": "hi-04", "language_group": "Hindi/Hinglish", "text": "Signal kaam nahi kar raha, junction par bahut traffic jam hai.", "location_area": "Silk Board", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BTP", "expected_urgency": "A1"},
    {"id": "hi-05", "language_group": "Hindi/Hinglish", "text": "हमारे घर के पास नाली का पानी सड़क पर बह रहा है।", "location_area": "Yelahanka", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BWSSB", "expected_urgency": "A2"},
    {"id": "hi-06", "language_group": "Hindi/Hinglish", "text": "रात से पूरे मोहल्ले की बिजली बंद है, जरूरी सेवा बहाल करें।", "location_area": "Hoodi", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "A1"},
    {"id": "hi-07", "language_group": "Hindi/Hinglish", "text": "हमारे पार्क में टूटी बेंच हटाकर नई बेंच लगवाइए।", "location_area": "Banashankari", "selected_language": "Hindi", "expected_valid": True, "expected_department": "GENERAL", "expected_urgency": "A3"},
    {"id": "hi-08", "language_group": "Hindi/Hinglish", "text": "Footpath pe construction material pada hai, pedestrians ko chalne mein dikkat hai.", "location_area": "MG Road", "selected_language": "Hindi", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    # English / Kanglish (8)
    {"id": "en-01", "language_group": "English/Kanglish", "text": "There is a deep pothole near the school gate that needs repair.", "location_area": "HBR Layout", "selected_language": "English", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    {"id": "en-02", "language_group": "English/Kanglish", "text": "A live electric wire is down on the footpath and sparking.", "location_area": "Electronic City", "selected_language": "English", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "E"},
    {"id": "en-03", "language_group": "English/Kanglish", "text": "No water has reached our apartment for three days; please restore supply.", "location_area": "Sarjapur Road", "selected_language": "English", "expected_valid": True, "expected_department": "BWSSB", "expected_urgency": "A1"},
    {"id": "en-04", "language_group": "English/Kanglish", "text": "Traffic signal at the junction is stuck on red and causing a long queue.", "location_area": "Hebbal", "selected_language": "English", "expected_valid": True, "expected_department": "BTP", "expected_urgency": "A1"},
    {"id": "en-05", "language_group": "English/Kanglish", "text": "Our lane garbage has not been collected for five days.", "location_area": "Kengeri", "selected_language": "English", "expected_valid": True, "expected_department": "BBMP", "expected_urgency": "A2"},
    {"id": "en-06", "language_group": "English/Kanglish", "text": "Water is overflowing from a broken sewage pipe and flooding the road.", "location_area": "Banaswadi", "selected_language": "English", "expected_valid": True, "expected_department": "BWSSB", "expected_urgency": "A1"},
    {"id": "en-07", "language_group": "English/Kanglish", "text": "Please install a public drinking-water fountain in the neighborhood park.", "location_area": "Arekere", "selected_language": "English", "expected_valid": True, "expected_department": "GENERAL", "expected_urgency": "A3"},
    {"id": "en-08", "language_group": "English/Kanglish", "text": "Streetlight near our bus stop is not working after the recent rain.", "location_area": "Brookefield", "selected_language": "English", "expected_valid": True, "expected_department": "BESCOM", "expected_urgency": "A2"},
    # Non-civic inputs (6)
    {"id": "nc-01", "language_group": "Non-Civic", "text": "asdf qwer zzz 918273", "location_area": "Bengaluru", "selected_language": "English", "expected_valid": False, "expected_department": None, "expected_urgency": None},
    {"id": "nc-02", "language_group": "Non-Civic", "text": "How do I make masala dosa at home?", "location_area": "Bengaluru", "selected_language": "English", "expected_valid": False, "expected_department": None, "expected_urgency": None},
    {"id": "nc-03", "language_group": "Non-Civic", "text": "Hi there, hope you are having a nice day!", "location_area": "Bengaluru", "selected_language": "English", "expected_valid": False, "expected_department": None, "expected_urgency": None},
    {"id": "nc-04", "language_group": "Non-Civic", "text": "Buy cheap followers now, click my promotion link.", "location_area": "Bengaluru", "selected_language": "English", "expected_valid": False, "expected_department": None, "expected_urgency": None},
    {"id": "nc-05", "language_group": "Non-Civic", "text": "Who won the cricket match yesterday?", "location_area": "Bengaluru", "selected_language": "English", "expected_valid": False, "expected_department": None, "expected_urgency": None},
    {"id": "nc-06", "language_group": "Non-Civic", "text": "ನಮಸ್ಕಾರ, ಇಂದು ಹವಾಮಾನ ಹೇಗಿದೆ?", "location_area": "Bengaluru", "selected_language": "Kannada", "expected_valid": False, "expected_department": None, "expected_urgency": None},
]


def _case_correct(case: dict[str, Any], actual: dict[str, Any]) -> bool:
    if actual["is_valid_civic_complaint"] != case["expected_valid"]:
        return False
    if not case["expected_valid"]:
        return True
    return (
        actual["department"] == case["expected_department"]
        and actual["urgency_code"] == case["expected_urgency"]
    )


def _accuracy(correct: int, total: int) -> dict[str, int | float]:
    return {
        "correct": correct,
        "total": total,
        "accuracy": round(correct / total, 4) if total else 0.0,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--delay", type=float, default=1.0, help="Seconds between Gemini calls (default: 1.0)")
    args = parser.parse_args()
    if args.delay < 0:
        parser.error("--delay cannot be negative")

    results: list[dict[str, Any]] = []
    total_latency = 0.0
    for index, case in enumerate(CASES):
        started = perf_counter()
        result_record: dict[str, Any] = {
            "case": case,
            "actual": None,
            "latency_seconds": None,
            "outcome": "api_failure",
            "error_type": None,
            "failure_category": None,
        }
        try:
            triage = run_ai_triage(
                case["text"],
                case["location_area"],
                case["selected_language"],
                case["expected_department"] or "GENERAL",
            )
            actual = triage.model_dump()
            result_record["actual"] = actual
            result_record["outcome"] = (
                "correct" if _case_correct(case, actual) else "misclassification"
            )
        except Exception as exc:
            result_record["error_type"] = type(exc).__name__
            result_record["failure_category"] = (
                "timeout" if "timeout" in type(exc).__name__.casefold()
                else "api_error"
            )
        latency = perf_counter() - started
        result_record["latency_seconds"] = round(latency, 4)
        total_latency += latency
        results.append(result_record)
        if index < len(CASES) - 1 and args.delay:
            time.sleep(args.delay)

    successful = [item for item in results if item["actual"] is not None]
    spam_cases = [item for item in successful]
    spam_correct = sum(
        item["actual"]["is_valid_civic_complaint"] == item["case"]["expected_valid"]
        for item in spam_cases
    )
    valid_successes = [
        item for item in successful if item["case"]["expected_valid"]
    ]
    department_correct = sum(
        item["actual"]["is_valid_civic_complaint"]
        and item["actual"]["department"] == item["case"]["expected_department"]
        for item in valid_successes
    )
    urgency_correct = sum(
        item["actual"]["is_valid_civic_complaint"]
        and item["actual"]["urgency_code"] == item["case"]["expected_urgency"]
        for item in valid_successes
    )
    groups: dict[str, dict[str, int | float]] = {}
    for group in ("Kannada", "Hindi/Hinglish", "English/Kanglish", "Non-Civic"):
        grouped = [item for item in results if item["case"]["language_group"] == group]
        groups[group] = _accuracy(
            sum(
                item["outcome"] == "correct"
                for item in grouped
            ),
            len(grouped),
        )
    summary = {
        "total_cases": len(CASES),
        "api_failures": sum(item["actual"] is None for item in results),
        "timeout_failures": sum(item["failure_category"] == "timeout" for item in results),
        "api_errors": sum(item["failure_category"] == "api_error" for item in results),
        "misclassifications": sum(item["outcome"] == "misclassification" for item in results),
        "spam_relevance_detection": _accuracy(spam_correct, len(spam_cases)),
        "department_routing_valid_cases": _accuracy(department_correct, len(valid_successes)),
        "urgency_classification_valid_cases": _accuracy(urgency_correct, len(valid_successes)),
        "average_latency_seconds": round(total_latency / len(results), 4) if results else 0.0,
        "language_group_accuracy": groups,
    }
    output = Path(__file__).with_name("evaluation_results.json")
    output.write_text(
        json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print("Civic complaint triage evaluation (Gemini)")
    print(f"Cases: {summary['total_cases']} | API/timeout failures: {summary['api_failures']} | Misclassifications: {summary['misclassifications']}")
    print(f"{'Metric':<40} {'Correct / Scored':>18} {'Accuracy':>12}")
    print("-" * 72)
    for label, key in (
        ("Spam/relevance detection", "spam_relevance_detection"),
        ("Department routing (valid cases)", "department_routing_valid_cases"),
        ("Urgency classification (valid cases)", "urgency_classification_valid_cases"),
    ):
        metric = summary[key]
        print(f"{label:<40} {metric['correct']:>7} / {metric['total']:<9} {metric['accuracy'] * 100:>9.2f}%")
    print(f"Average triage latency: {summary['average_latency_seconds']:.4f}s")
    print(f"{'Language group':<40} {'Correct / Cases':>18} {'Accuracy':>12}")
    print("-" * 72)
    for group, metric in groups.items():
        print(f"{group:<40} {metric['correct']:>7} / {metric['total']:<9} {metric['accuracy'] * 100:>9.2f}%")
    print(f"Full case results: {output}")


if __name__ == "__main__":
    main()
