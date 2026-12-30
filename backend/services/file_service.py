
import uuid
import zipfile
from pathlib import Path, PurePosixPath

from fastapi import HTTPException, UploadFile


# Upload klasörünün konumu
BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "uploads"


# Güvenlik limitleri
MAX_FILE_SIZE = 50 * 1024 * 1024
MAX_FILES_IN_ARCHIVE = 2000
MAX_UNCOMPRESSED_SIZE = 200 * 1024 * 1024
MAX_COMPRESSION_RATIO = 100

# Kaynak kod uzantıları
SUPPORTED_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx",
    ".java", ".c", ".cpp", ".h", ".hpp",
    ".cs", ".go", ".php", ".rb", ".rs",
    ".html", ".css", ".sql", ".json",
    ".xml", ".yaml", ".yml", ".toml"
}

# Kod okuma limitleri
MAX_SOURCE_FILE_SIZE = 512 * 1024
MAX_TOTAL_SOURCE_SIZE = 5 * 1024 * 1024


def validate_archive_path(filename: str) -> bool:
    """ZIP içerisindeki dosya yolunu kontrol eder."""

    normalized_path = filename.replace("\\", "/")
    archive_path = PurePosixPath(normalized_path)

    if (
        archive_path.is_absolute()
        or ".." in archive_path.parts
        or (
            archive_path.parts
            and ":" in archive_path.parts[0]
        )
    ):
        return False

    return True


async def save_project_file(file: UploadFile) -> dict:
    """
    ZIP proje dosyasını doğrular ve güvenli şekilde kaydeder.
    """

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Dosya adı bulunamadı."
        )

    if Path(file.filename).suffix.lower() != ".zip":
        raise HTTPException(
            status_code=400,
            detail="Şimdilik yalnızca ZIP dosyaları destekleniyor."
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}.zip"
    file_path = UPLOAD_DIR / stored_filename

    total_size = 0

    try:
        with file_path.open("wb") as destination:
            while True:
                chunk = await file.read(1024 * 1024)

                if not chunk:
                    break

                total_size += len(chunk)

                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Dosya boyutu 50 MB sınırını aşıyor."
                    )

                destination.write(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=400,
                detail="Yüklenen dosya boş."
            )

        if not zipfile.is_zipfile(file_path):
            raise HTTPException(
                status_code=400,
                detail="Geçerli bir ZIP dosyası yükleyin."
            )

        with zipfile.ZipFile(file_path, "r") as archive:
            entries = archive.infolist()

            if len(entries) > MAX_FILES_IN_ARCHIVE:
                raise HTTPException(
                    status_code=400,
                    detail="ZIP arşivinde çok fazla dosya bulunuyor."
                )

            total_uncompressed = 0

            for entry in entries:
                if not validate_archive_path(entry.filename):
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP içerisinde güvenli olmayan dosya yolu bulundu."
                    )

                unix_mode = entry.external_attr >> 16

                if (unix_mode & 0o170000) == 0o120000:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP içerisinde sembolik bağlantı desteklenmiyor."
                    )

                total_uncompressed += entry.file_size

                if total_uncompressed > MAX_UNCOMPRESSED_SIZE:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP dosyasının açılmış boyutu çok büyük."
                    )

                if entry.file_size > 0:
                    if entry.compress_size == 0:
                        raise HTTPException(
                            status_code=400,
                            detail="Şüpheli ZIP sıkıştırması tespit edildi."
                        )

                    ratio = entry.file_size / entry.compress_size

                    if ratio > MAX_COMPRESSION_RATIO:
                        raise HTTPException(
                            status_code=400,
                            detail="ZIP sıkıştırma oranı güvenlik sınırını aşıyor."
                        )

            corrupted_file = archive.testzip()

            if corrupted_file:
                raise HTTPException(
                    status_code=400,
                    detail="ZIP içerisinde bozuk bir dosya bulundu."
                )

        return {
            "message": "Proje dosyası başarıyla yüklendi.",
            "filename": file.filename,
            "stored_filename": stored_filename,
            "file_size": total_size,
            "file_count": len(entries),
            "status": "uploaded"
        }

    except HTTPException:
        file_path.unlink(missing_ok=True)
        raise

    except zipfile.BadZipFile:
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=400,
            detail="ZIP dosyası okunamadı."
        )

    except Exception:
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Dosya yüklenirken beklenmeyen bir hata oluştu."
        )

    finally:
        await file.close()


def inspect_project_archive(stored_filename: str) -> dict:
    """
    ZIP dosyasının içeriğini listeler ve dosya türlerini belirler.
    """

    if (
        not stored_filename
        or Path(stored_filename).name != stored_filename
        or not stored_filename.endswith(".zip")
    ):
        raise HTTPException(
            status_code=400,
            detail="Geçersiz dosya adı."
        )

    file_path = UPLOAD_DIR / stored_filename

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Yüklenen proje dosyası bulunamadı."
        )

    try:
        with zipfile.ZipFile(file_path, "r") as archive:
            entries = archive.infolist()

            if len(entries) > MAX_FILES_IN_ARCHIVE:
                raise HTTPException(
                    status_code=400,
                    detail="ZIP arşivinde çok fazla dosya bulunuyor."
                )

            files = []
            code_files = []
            other_files = []
            total_size = 0

            for entry in entries:
                if entry.is_dir():
                    continue

                if not validate_archive_path(entry.filename):
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP içerisinde güvenli olmayan dosya yolu bulundu."
                    )

                total_size += entry.file_size

                if total_size > MAX_UNCOMPRESSED_SIZE:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP dosyasının açılmış boyutu çok büyük."
                    )

                extension = Path(entry.filename).suffix.lower()

                file_info = {
                    "path": entry.filename,
                    "extension": extension or "uzantısız",
                    "size": entry.file_size
                }

                files.append(file_info)

                if extension in SUPPORTED_EXTENSIONS:
                    code_files.append(file_info)
                else:
                    other_files.append(file_info)

            return {
                "message": "Proje arşivi başarıyla incelendi.",
                "stored_filename": stored_filename,
                "total_files": len(files),
                "code_file_count": len(code_files),
                "other_file_count": len(other_files),
                "code_files": code_files,
                "other_files": other_files,
                "status": "inspected"
            }

    except HTTPException:
        raise

    except (zipfile.BadZipFile, OSError):
        raise HTTPException(
            status_code=400,
            detail="ZIP arşivi okunamadı."
        )


def read_project_files(stored_filename: str) -> dict:
    """
    ZIP içerisindeki kaynak kodları belleğe okur.
    Dosyaları diske çıkartmaz ve çalıştırmaz.
    """

    if (
        not stored_filename
        or Path(stored_filename).name != stored_filename
        or not stored_filename.endswith(".zip")
    ):
        raise HTTPException(
            status_code=400,
            detail="Geçersiz dosya adı."
        )

    file_path = UPLOAD_DIR / stored_filename

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Yüklenen proje dosyası bulunamadı."
        )

    source_files = []
    skipped_files = []
    total_source_size = 0
    total_uncompressed = 0

    try:
        with zipfile.ZipFile(file_path, "r") as archive:
            entries = archive.infolist()

            if len(entries) > MAX_FILES_IN_ARCHIVE:
                raise HTTPException(
                    status_code=400,
                    detail="ZIP arşivinde çok fazla dosya bulunuyor."
                )

            for entry in entries:
                if entry.is_dir():
                    continue

                if not validate_archive_path(entry.filename):
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP içerisinde güvenli olmayan dosya yolu bulundu."
                    )

                unix_mode = entry.external_attr >> 16

                if (unix_mode & 0o170000) == 0o120000:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP içerisinde sembolik bağlantı bulundu."
                    )

                total_uncompressed += entry.file_size

                if total_uncompressed > MAX_UNCOMPRESSED_SIZE:
                    raise HTTPException(
                        status_code=400,
                        detail="ZIP dosyasının açılmış boyutu çok büyük."
                    )

                extension = Path(entry.filename).suffix.lower()

                if extension not in SUPPORTED_EXTENSIONS:
                    continue

                if entry.flag_bits & 0x1:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "Şifreli dosyalar desteklenmiyor."
                    })
                    continue

                if entry.file_size > MAX_SOURCE_FILE_SIZE:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "Dosya boyutu okuma sınırını aşıyor."
                    })
                    continue

                if total_source_size + entry.file_size > MAX_TOTAL_SOURCE_SIZE:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "Toplam kaynak kod boyutu sınırını aşıyor."
                    })
                    continue

                if entry.file_size > 0:
                    if entry.compress_size == 0:
                        raise HTTPException(
                            status_code=400,
                            detail="Şüpheli ZIP sıkıştırması tespit edildi."
                        )

                    ratio = entry.file_size / entry.compress_size

                    if ratio > MAX_COMPRESSION_RATIO:
                        raise HTTPException(
                            status_code=400,
                            detail="ZIP sıkıştırma oranı güvenlik sınırını aşıyor."
                        )

                with archive.open(entry, "r") as source:
                    raw_content = source.read(MAX_SOURCE_FILE_SIZE + 1)

                if len(raw_content) > MAX_SOURCE_FILE_SIZE:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "Dosya okuma sınırını aşıyor."
                    })
                    continue

                if b"\x00" in raw_content:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "Dosya metin tabanlı değil."
                    })
                    continue

                try:
                    content = raw_content.decode("utf-8-sig")
                except UnicodeDecodeError:
                    skipped_files.append({
                        "path": entry.filename,
                        "reason": "UTF-8 kodlaması desteklenmiyor."
                    })
                    continue

                source_files.append({
                    "path": entry.filename,
                    "extension": extension,
                    "size": len(raw_content),
                    "content": content
                })

                total_source_size += len(raw_content)

        return {
            "message": "Kaynak kod dosyaları başarıyla okundu.",
            "stored_filename": stored_filename,
            "source_file_count": len(source_files),
            "skipped_file_count": len(skipped_files),
            "total_source_size": total_source_size,
            "source_files": source_files,
            "skipped_files": skipped_files,
            "status": "read"
        }

    except HTTPException:
        raise

    except (zipfile.BadZipFile, OSError, RuntimeError):
        raise HTTPException(
            status_code=400,
            detail="ZIP içerisindeki kaynak dosyalar okunamadı."
        )
