
import re
from pathlib import PurePosixPath


VULNERABILITY_PATTERNS = {
    "GHSA-qw6h-vgh9-j6wx": [
        r"\.redirect\s*\("
    ],
    "GHSA-rv95-896h-c2vc": [
        r"\.redirect\s*\(",
        r"\.location\s*\("
    ]
}

USER_INPUT_PATTERNS = [
    r"req\.query",
    r"req\.params",
    r"req\.body",
    r"request\.args",
    r"request\.form",
    r"request\.json"
]

WEAK_VALIDATION_PATTERNS = [
    r"\.startsWith\s*\(",
    r"\.endsWith\s*\(",
    r"\.includes\s*\("
]

URL_PARSE_PATTERN = (
    r"(?:(?:const|let|var)\s+)?(\w+)\s*=\s*"
    r"(?:new\s+URL|URL\.parse)\s*\(\s*(\w+)"
)

HOSTNAME_VALIDATION_PATTERNS = [
    r"\.hostname\s*={2,3}\s*",
    r"\.hostname\s*!={1,2}\s*"
]

ALLOWLIST_PATTERN = r"(?:allowlist|whitelist)"


def find_block_end(lines: list, start_index: int):
    """
    Açılan süslü parantezin kapandığı satırı bulur.
    Basit satır tabanlı analizdir.
    """

    depth = 0
    started = False

    for index in range(start_index, len(lines)):

        line = lines[index]

        for char in line:
            if char == "{":
                depth += 1
                started = True
            elif char == "}":
                depth -= 1

                if started and depth == 0:
                    return index

    return None



def analyze_validation_flow(
    lines: list,
    usage_line: int,
    variable: str,
    url_aliases: list
) -> dict:

    evidence = []

    for index, line in enumerate(lines):

        if index + 1 >= usage_line:
            break

        references_variable = bool(
            re.search(rf"\b{re.escape(variable)}\b", line)
        )

        references_alias = any(
            re.search(
                rf"\b{re.escape(alias)}\s*\.\s*hostname\b",
                line
            )
            for alias in url_aliases
        )

        hostname_check = any(
            re.search(pattern, line, re.IGNORECASE)
            for pattern in HOSTNAME_VALIDATION_PATTERNS
        )

        if not (
            references_variable or references_alias
        ) or not hostname_check:
            continue

        if not re.search(r"\bif\s*\(", line):
            continue

        block_end = find_block_end(lines, index)

        if block_end is None:
            continue

        redirect_inside_if = any(
            re.search(r"\.redirect\s*\(|\.location\s*\(", lines[j])
            for j in range(index + 1, min(block_end + 1, usage_line))
        )

        if not redirect_inside_if:
            continue

        # } else { veya ayrı satırdaki else kontrolü
        else_line_index = block_end
        else_line = lines[else_line_index]

        has_else = bool(
            re.search(r"}\s*else\s*{", else_line)
        )

        if not has_else:
            else_line_index = block_end + 1

            while (
                else_line_index < len(lines)
                and not lines[else_line_index].strip()
            ):
                else_line_index += 1

            if else_line_index < len(lines):
                has_else = bool(
                    re.match(r"\s*else\b", lines[else_line_index])
                )

        rejection_branch = False

       

        if has_else:
            if re.search(r"}\s*else\s*{", lines[else_line_index]):
                else_lines = [lines[else_line_index]]
                depth = 1

                for item in lines[else_line_index + 1:]:
                    else_lines.append(item)
                    depth += item.count("{")
                    depth -= item.count("}")

                    if depth == 0:
                        break
            else:
                else_end = find_block_end(lines, else_line_index)
                else_lines = (
                    lines[else_line_index:else_end + 1]
                    if else_end is not None
                    else []
                )

            else_has_redirect = any(
                re.search(
                    r"\.redirect\s*\(|\.location\s*\(",
                    item
                )
                for item in else_lines
            )

            rejection_branch = (
                bool(else_lines)
                and not else_has_redirect
                and any(
                    re.search(
                        r"\.status\s*\(|\.send\s*\(|\.json\s*\(|throw\b|return\b",
                        item
                    )
                    for item in else_lines
                )
            )

                

        evidence.append({
            "line": index + 1,
            "code": line.strip(),
            "type": "conditional_hostname_check"
        })

        return {
            "validation_flow_status": "guarded_redirect_detected",
            "rejection_branch_detected": rejection_branch,
            "flow_evidence": evidence
        }

    return {
        "validation_flow_status": "validation_flow_uncertain",
        "rejection_branch_detected": False,
        "flow_evidence": evidence
    }



def analyze_file_context(path: str, content: str, patterns: list) -> list:

    lines = content.splitlines()
    sources = []
    usages = []

    for line_number, line in enumerate(lines, start=1):

        for pattern in USER_INPUT_PATTERNS:
            if re.search(pattern, line):

                variable_match = re.search(
                    r"(?:const|let|var)\s+(\w+)\s*=\s*",
                    line
                )

                if variable_match:
                    sources.append({
                        "variable": variable_match.group(1),
                        "line": line_number
                    })

        for pattern in patterns:
            for match in re.finditer(pattern, line):

                call_start = match.end()
                call_end = line.find(")", call_start)

                if call_end == -1:
                    call_end = len(line)

                usages.append({
                    "file": path,
                    "line": line_number,
                    "code": line.strip(),
                    "arguments": line[call_start:call_end]
                })

    results = []

    for usage in usages:

        matched_variables = []

        for source in sources:
            variable = source["variable"]

            if re.search(
                rf"\b{re.escape(variable)}\b",
                usage["arguments"]
            ):
                matched_variables.append({
                    "variable": variable,
                    "source_line": source["line"]
                })

        strong_evidence = []
        weak_evidence = []
        flow_results = []

        parse_error_handling = False

        for source in matched_variables:
            variable = source["variable"]
            url_aliases = []

            for line_number, line in enumerate(lines, start=1):

                if line_number >= usage["line"]:
                    break

                parse_match = re.search(
                    URL_PARSE_PATTERN,
                    line
                )

                if parse_match:
                    alias, original_variable = parse_match.groups()

                    if original_variable == variable:
                        url_aliases.append(alias)
                                                # try/catch içinde URL ayrıştırma kontrolü
                        try_found = False
                        catch_found = False

                        for check_line in lines[:line_number + 1]:
                            if re.search(r"\btry\s*\{", check_line):
                                try_found = True

                        for check_line in lines[line_number:]:
                            if re.search(r"\bcatch\s*\(", check_line):
                                catch_found = True
                                break

                        if try_found and catch_found:
                            parse_error_handling = True
            for line_number, line in enumerate(lines, start=1):

                if line_number >= usage["line"]:
                    break

                references_variable = bool(
                    re.search(
                        rf"\b{re.escape(variable)}\b",
                        line
                    )
                )

                references_alias = any(
                    re.search(
                        rf"\b{re.escape(alias)}\s*\.\s*hostname\b",
                        line
                    )
                    for alias in url_aliases
                )

                if not references_variable and not references_alias:
                    continue

                if any(
                    re.search(pattern, line, re.IGNORECASE)
                    for pattern in HOSTNAME_VALIDATION_PATTERNS
                ):
                    strong_evidence.append({
                        "line": line_number,
                        "code": line.strip(),
                        "type": "hostname_check"
                    })

                elif any(
                    re.search(pattern, line, re.IGNORECASE)
                    for pattern in WEAK_VALIDATION_PATTERNS
                ):
                    weak_evidence.append({
                        "line": line_number,
                        "code": line.strip(),
                        "type": "weak_string_check"
                    })

                elif re.search(
                    ALLOWLIST_PATTERN,
                    line,
                    re.IGNORECASE
                ):
                    weak_evidence.append({
                        "line": line_number,
                        "code": line.strip(),
                        "type": "allowlist_reference"
                    })

            if strong_evidence:
                flow_results.append(
                    analyze_validation_flow(
                        lines,
                        usage["line"],
                        variable,
                        url_aliases
                    )
                )

        if strong_evidence:
            validation_status = "strong_validation_detected"
        elif weak_evidence:
            validation_status = "weak_validation_detected"
        elif matched_variables:
            validation_status = "no_validation_detected"
        else:
            validation_status = "validation_uncertain"

        validation_flow_status = (
            "guarded_redirect_detected"
            if any(
                item["validation_flow_status"]
                == "guarded_redirect_detected"
                for item in flow_results
            )
            else "validation_flow_uncertain"
        )

        rejection_branch_detected = any(
            item["rejection_branch_detected"]
            for item in flow_results
        )

        results.append({
            "file": usage["file"],
            "line": usage["line"],
            "code": usage["code"],
            "user_input_variables": matched_variables,
            "validation_status": validation_status,
            "validation_evidence": strong_evidence + weak_evidence,
            "validation_flow_status": validation_flow_status,
            "rejection_branch_detected": rejection_branch_detected,
            "parse_error_handling": parse_error_handling,
            "potentially_exposed": bool(matched_variables)
        })

    return results


def analyze_vulnerability_context(
    vulnerabilities: list,
    source_files: list
) -> dict:

    results = []

    for vulnerability in vulnerabilities:

        vulnerability_id = vulnerability.get("id")
        patterns = VULNERABILITY_PATTERNS.get(
            vulnerability_id, []
        )

        affected_usages = []

        if patterns:
            for source_file in source_files:

                path = source_file.get("path", "")
                content = source_file.get("content", "")

                if PurePosixPath(path).suffix.lower() not in {
                    ".js", ".jsx", ".ts", ".tsx"
                }:
                    continue

                file_results = analyze_file_context(
                    path,
                    content,
                    patterns
                )

                affected_usages.extend(file_results)

        user_input_found = any(
            usage["potentially_exposed"]
            for usage in affected_usages
        )

        if user_input_found:
            context_status = "potentially_exposed"
        elif affected_usages:
            context_status = "function_used"
        else:
            context_status = "not_found"

        results.append({
            "vulnerability_id": vulnerability_id,
            "summary": vulnerability.get("summary"),
            "context_status": context_status,
            "affected_usages": affected_usages,
            "user_input_found": user_input_found
        })

    return {
        "message": "Bağlam analizi tamamlandı.",
        "analyzed_vulnerability_count": len(results),
        "results": results,
        "status": "analyzed"
    }
