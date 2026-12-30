
import json
from pathlib import PurePosixPath


def analyze_dependencies(source_files: list) -> dict:
    """
    Proje içerisindeki bağımlılık dosyalarını tespit eder
    ve paket isimleri ile sürümlerini çıkarır.
    """

    dependencies = []
    analyzed_files = []
    errors = []

    for file in source_files:
        file_path = file.get("path", "")
        content = file.get("content", "")

        filename = PurePosixPath(file_path).name.lower()

        # package.json analizi
        if filename == "package.json":
            analyzed_files.append(file_path)

            try:
                data = json.loads(content)

                package_groups = [
                    "dependencies",
                    "devDependencies",
                    "optionalDependencies"
                ]

                for group in package_groups:
                    packages = data.get(group, {})

                    if not isinstance(packages, dict):
                        continue

                    for package_name, version in packages.items():
                        dependencies.append({
                            "name": package_name,
                            "version": str(version),
                            "ecosystem": "npm",
                            "type": group,
                            "source_file": file_path
                        })

            except (json.JSONDecodeError, AttributeError):
                errors.append({
                    "file": file_path,
                    "reason": "Geçersiz package.json formatı."
                })

        # requirements.txt analizi
        elif filename == "requirements.txt":
            analyzed_files.append(file_path)

            for line_number, line in enumerate(
                content.splitlines(), start=1
            ):
                line = line.strip()

                if not line or line.startswith(("#", "-")):
                    continue

                for operator in ("===", "==", "~=", ">=", "<=", "!=", ">", "<"):
                    if operator in line:
                        name, version = line.split(operator, 1)

                        dependencies.append({
                            "name": name.strip(),
                            "version": version.strip(),
                            "ecosystem": "pypi",
                            "type": "runtime",
                            "source_file": file_path,
                            "line": line_number
                        })
                        break

    return {
        "message": "Bağımlılık analizi tamamlandı.",
        "analyzed_files": analyzed_files,
        "dependency_count": len(dependencies),
        "dependencies": dependencies,
        "errors": errors,
        "status": "analyzed"
    }
