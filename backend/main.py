
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from services.analysis_engine import analyze_dependencies
from services.vulnerability_detector import scan_dependencies
from services.context_analyzer import analyze_vulnerability_context
from services.risk_scorer import calculate_risk

from services.file_service import (
    save_project_file,
    inspect_project_archive,
    read_project_files
)


app = FastAPI(
    title="VulnSight AI",
    description="Context-Aware Vulnerability Analysis",
    version="0.1.0"
)


# Frontend bağlantısı
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "project": "VulnSight AI",
        "status": "running",
        "message": "Security analysis system is ready."
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "backend": "online"
    }


# Proje dosyası yükleme API'si
@app.post("/api/upload")
async def upload_project(file: UploadFile = File(...)):
    result = await save_project_file(file)
    return result


# ZIP proje içeriğini inceleme API'si
@app.get("/api/inspect/{stored_filename}")
def inspect_project(stored_filename: str):
    result = inspect_project_archive(stored_filename)
    return result


# ZIP içerisindeki kaynak kodları okuma API'si
@app.get("/api/read/{stored_filename}")
def read_project(stored_filename: str):
    result = read_project_files(stored_filename)
    return result
# Proje bağımlılıklarını analiz etme API'si
@app.get("/api/analyze/{stored_filename}")
def analyze_project(stored_filename: str):
    project_data = read_project_files(stored_filename)

    result = analyze_dependencies(
        project_data["source_files"]
    )

    return result

# Proje güvenlik açıklarını tarama ve bağlam analizi API'si

# Proje güvenlik taraması, bağlam analizi ve risk değerlendirmesi
@app.get("/api/scan/{stored_filename}")
async def scan_project(stored_filename: str):
    project_data = read_project_files(stored_filename)
    source_files = project_data["source_files"]

    # 1. Bağımlılık analizi
    dependency_data = analyze_dependencies(source_files)

    # 2. Güvenlik açığı taraması
    scan_result = await scan_dependencies(
        dependency_data["dependencies"]
    )

    # 3. Güvenlik açıklarını tek listede toplama
    all_vulnerabilities = []

    for package_result in scan_result["results"]:
        for vulnerability in package_result.get("vulnerabilities", []):
            all_vulnerabilities.append(vulnerability)

    # 4. Bağlam analizi
    context_result = analyze_vulnerability_context(
        all_vulnerabilities,
        source_files
    )

      # 5. Risk değerlendirmesi
    risk_result = calculate_risk(
        context_result["results"],
        all_vulnerabilities
    )
    return {
        "project": stored_filename,
        "dependency_count": dependency_data["dependency_count"],
        "security_scan": scan_result,
        "context_analysis": context_result,
        "risk_assessment": risk_result
    }
