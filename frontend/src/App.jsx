import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './App.css'

gsap.registerPlugin(ScrollTrigger)

const API_BASE = 'http://127.0.0.1:8000'

function Shield() {
  return (
    <svg className="shield-svg" viewBox="0 0 360 390" fill="none">
      <defs>
        <linearGradient id="shieldFill" x1="180" y1="30" x2="180" y2="370">
          <stop offset="0%" stopColor="#a855f7" stopOpacity=".16" />
          <stop offset="55%" stopColor="#6d28d9" stopOpacity=".4" />
          <stop offset="100%" stopColor="#e879f9" stopOpacity=".9" />
        </linearGradient>
        <linearGradient id="shieldStroke" x1="70" y1="40" x2="290" y2="370">
          <stop stopColor="#c084fc" />
          <stop offset=".55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <path
        d="M180 24 L315 88 L302 216 Q286 315 180 370 Q74 315 58 216 L45 88 Z"
        fill="#8b5cf6"
        opacity=".25"
      />
      <path
        d="M180 24 L315 88 L302 216 Q286 315 180 370 Q74 315 58 216 L45 88 Z"
        fill="url(#shieldFill)"
        stroke="url(#shieldStroke)"
        strokeWidth="2.5"
      />
      <path
        d="M180 49 L288 101 L277 211 Q262 291 180 341 Q98 291 83 211 L72 101 Z"
        stroke="#d8b4fe"
        strokeOpacity=".7"
        strokeWidth="1.5"
      />
      <circle cx="180" cy="172" r="34" fill="#171020" />
      <path d="M160 198 H200 L207 260 H153 Z" fill="#171020" />
    </svg>
  )
}

function App() {
  const processRef = useRef(null)
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState(null)
  const [status, setStatus] = useState('')
  const [activeFinding, setActiveFinding] = useState(0)

  useLayoutEffect(() => {
    const section = processRef.current

    if (!section || window.matchMedia('(max-width: 760px)').matches) {
      return
    }

    const ctx = gsap.context(() => {
      const line = section.querySelector('.story-line')
      const node = section.querySelector('.story-node')
      const card = section.querySelector('.story-card')
      const shell = section.querySelector('.story-object')

      if (!line || !node || !card || !shell) return

      gsap.set(shell, {
        width: 520,
        height: 76,
        rotation: -4,
        y: 0,
      })

      gsap.set(line, {
        autoAlpha: 1,
        scale: 1,
      })

      gsap.set(node, {
        autoAlpha: 0,
        scale: 0.7,
      })

      gsap.set(card, {
        autoAlpha: 0,
        scale: 0.85,
      })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=2400',
          scrub: 1,
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })

      tl.to({}, { duration: 1 })

      tl.to(line, {
        autoAlpha: 0,
        scale: 0.8,
        duration: 0.6,
      })

      tl.to(shell, {
        width: 190,
        height: 110,
        rotation: 0,
        borderRadius: 22,
        duration: 1.2,
        ease: 'power2.inOut',
      }, '<')

      tl.to(node, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.7,
        ease: 'power2.out',
      })

      tl.to({}, { duration: 0.8 })

      tl.to(node, {
        autoAlpha: 0,
        scale: 0.8,
        duration: 0.5,
      })

      tl.to(shell, {
        width: 480,
        height: 230,
        rotation: 0,
        borderRadius: 16,
        duration: 1.4,
        ease: 'power2.inOut',
      }, '<')

      tl.to(card, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.8,
        ease: 'power2.out',
      }, '<0.5')
    }, section)

    return () => ctx.revert()
  }, [])

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    setError('')
    setResults(null)

    if (!file) {
      setSelectedFile(null)
      return
    }

    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('Lütfen yalnızca ZIP formatında bir dosya seç.')
      setSelectedFile(null)
      event.target.value = ''
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('Dosya boyutu 50 MB sınırını aşamaz.')
      setSelectedFile(null)
      event.target.value = ''
      return
    }

    setSelectedFile(file)
  }

  const handleScan = async () => {
    if (!selectedFile || loading) return

    setLoading(true)
    setError('')
    setResults(null)
    setStatus('Proje yükleniyor...')

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      const uploadResponse = await fetch(`${API_BASE}/api/upload`, {
        method: 'POST',
        body: formData,
      })

      const uploadData = await uploadResponse.json()

      if (!uploadResponse.ok) {
        throw new Error(uploadData.detail || 'Dosya yüklenemedi.')
      }

      const storedFilename =
        uploadData.stored_filename ||
        uploadData.filename ||
        uploadData.file_name

      if (!storedFilename) {
        throw new Error('Yükleme tamamlandı ancak dosya adı alınamadı.')
      }

      setStatus('Bağımlılıklar ve güvenlik açıkları analiz ediliyor...')

      const scanResponse = await fetch(
        `${API_BASE}/api/scan/${encodeURIComponent(storedFilename)}`
      )

      const scanData = await scanResponse.json()

      if (!scanResponse.ok) {
        throw new Error(scanData.detail || 'Analiz sırasında hata oluştu.')
      }

      setResults(scanData)
      setStatus('Analiz tamamlandı.')
    } catch (err) {
      setError(
        err.message ||
        'Sunucuya bağlanılamadı. Backend servisinin çalıştığından emin ol.'
      )
      setStatus('')
    } finally {
      setLoading(false)
    }
  }

  const getVulnerabilities = () => {
    if (!results) return []

    const packages = results.security_scan?.results || []

    return packages.flatMap((pkg) =>
      (pkg.vulnerabilities || []).map((item) => ({
        ...item,
        package_name: pkg.package,
        package_version: pkg.version,
        severity_label: item.severity?.some(
          (entry) => entry.type === 'CVSS_V3'
        )
          ? 'CVSS 3.1'
          : 'Advisory found',
      }))
    )
  }

  const getRisks = () => {
    if (!results) return []

    return results.risk_assessment?.results || []
  }

  const vulnerabilities = getVulnerabilities()
  const risks = getRisks()

  const dependencyCount =
    results?.dependency_count ??
    results?.dependency_analysis?.dependency_count ??
    results?.dependencies?.length ??
    0

  const averageRisk =
    results?.risk_assessment?.average_risk_score ?? null

  const getValue = (item, keys, fallback = 'Belirtilmemiş') => {
    for (const key of keys) {
      if (item?.[key] !== undefined && item[key] !== null) {
        return item[key]
      }
    }
    return fallback
  }

  return (
    <main>
            
<section className="hero-section landing-hero" id="home">
  <div className="ambient ambient-one" />
  <div className="ambient ambient-two" />

  <header className="landing-nav">
    <a href="#home" className="landing-brand">
      <img src="/vulnsight-logo.png" alt="VulnSight AI" />
    </a>

    <nav className="landing-links">
      <a href="#home">Ana Sayfa</a>
      <a href="#product">Özellikler</a>
      <a href="#technology">Nasıl Çalışır?</a>
      <a href="#about">Hakkında</a>
    </nav>

    <a href="#scanner" className="landing-dashboard">
      <span>▦</span> Dashboard
    </a>
  </header>

  <div className="landing-content">
    <div className="landing-left">
      <div className="landing-eyebrow">
        <span className="status-dot" />
        KOD GÜVENLİĞİ · BAĞLAMSAL RİSK ANALİZİ
      </div>

      <h1>
        Güvenlik Açıklarının
        <span>Ötesini Gör.</span>
      </h1>

      <p className="landing-description">
        VulnSight AI, kodlarınızdaki güvenlik açıklarını tespit eder,
        bağlamını analiz eder ve gerçek risk seviyesini ortaya koyar.
      </p>

      <div className="landing-actions">
        <a href="#scanner" className="landing-primary">
          ▶ Analize Başla
        </a>
        <a href="#technology" className="landing-secondary">
          Nasıl Çalışır? ↗
        </a>
      </div>

      <div className="landing-features">
        <article>
          <span>⬡</span>
          <h3>Açık Tespiti</h3>
          <p>Koddaki güvenlik açıklarını belirler.</p>
        </article>

        <article>
          <span>◈</span>
          <h3>Bağlam Analizi</h3>
          <p>Açığın kod içindeki kullanımını inceler.</p>
        </article>

        <article>
          <span>▥</span>
          <h3>Risk Değerlendirme</h3>
          <p>Riskleri önceliklendirir ve raporlar.</p>
        </article>
      </div>
    </div>

    <div className="landing-visual">
      <div className="visual-glow" />

      <div className="visual-orbit orbit-one" />
      <div className="visual-orbit orbit-two" />

      <div className="code-window">
        <div className="code-window-top">
          <div><i /><i /><i /></div>
          <span>SECURITY ANALYSIS</span>
        </div>

        <div className="code-content">
          <div><span>24</span> <b>const</b> target = request.query.url</div>
          <div><span>25</span> <b>const</b> parsed = new URL(target)</div>
          <div><span>26</span> <b>if</b> (isAllowed(parsed)) {'{'}</div>
          <div className="code-highlight">
            <span>27</span> response.redirect(target)
          </div>
          <div><span>28</span> {'}'}</div>
        </div>

        <div className="visual-finding">
          <div className="finding-warning">!</div>
          <div>
            <strong>Security Finding</strong>
            <span>Contextual analysis example</span>
          </div>
          <span className="finding-level">REVIEW</span>
        </div>
      </div>

      <div className="visual-caption">
        <span className="status-dot" />
        CONTEXT-AWARE SECURITY INTELLIGENCE
      </div>
    </div>
  </div>

  <a href="#product" className="landing-scroll">
    KEŞFET <span>↓</span>
  </a>
</section>

      <section className="intro-section" id="product">
        <div className="section-label">
          <span>01</span> / A DIFFERENT PERSPECTIVE
        </div>

        <div className="intro-layout">
          <h2>
            A vulnerability is
            <span> only the beginning.</span>
          </h2>

          <div className="intro-copy">
            <p>
              Traditional scanners identify known vulnerabilities.
              VulnSight AI goes further — examining how your application
              actually uses vulnerable components.
            </p>

            <a href="#technology" className="text-link">
              Discover our approach <span>→</span>
            </a>
          </div>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-number">01</span>
            <div className="feature-icon">⌘</div>
            <h3>Dependency Analysis</h3>
            <p>Identify project dependencies and known security advisories.</p>
          </article>

          <article className="feature-card">
            <span className="feature-number">02</span>
            <div className="feature-icon">◎</div>
            <h3>Code Context</h3>
            <p>Examine vulnerable function usage and related code evidence.</p>
          </article>

          <article className="feature-card">
            <span className="feature-number">03</span>
            <div className="feature-icon">◇</div>
            <h3>Risk Prioritization</h3>
            <p>Combine vulnerability severity with contextual findings.</p>
          </article>
        </div>
      </section>

      <section
        className="story-section"
        id="technology"
        ref={processRef}
      >
        <div className="story-background" />

        <div className="story-heading">
          <div className="section-label">
            <span>02</span> / ONE VULNERABILITY. THREE PERSPECTIVES.
          </div>

          <h2>
            Follow the
            <span> vulnerability.</span>
          </h2>

          <p>
            From a vulnerable line of code to an evidence-based risk.
          </p>
        </div>

        <div className="story-progress">
          <span>01 CODE</span>
          <span>02 CONTEXT</span>
          <span>03 RISK</span>
        </div>

        <div className="story-stage">
          <div className="story-object">
            <div className="story-line">
              <span className="line-number">12</span>
              <span className="line-code">
                <span>express</span>: "4.17.1"
              </span>
              <span className="line-warning">!</span>
            </div>

            <div className="story-node">
              <span className="node-pulse" />
              <strong>express</strong>
              <small>Vulnerable dependency</small>
            </div>

            <div className="story-card">
              <div className="story-card-header">
                <span>SECURITY FINDING</span>
                <span className="story-risk">HIGH</span>
              </div>

              <h3>Express dependency vulnerability</h3>
              <p>
                A vulnerable component was identified in the application.
                Its code reachability requires further verification.
              </p>

              <div className="story-evidence">
                <span className="evidence-dot" />
                Evidence: dependency identified
              </div>

              <div className="story-card-footer">
                <span>VULNSIGHT AI</span>
                <strong>#01 PRIORITY</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="story-caption">
          ONE ISSUE · FOLLOWED THROUGH THE ANALYSIS
        </div>
      </section>

      <section className="analysis-section" id="scanner">
        <div className="section-label">
          <span>03</span> / SECURITY SCANNER
        </div>

        <div className="analysis-heading">
          <h2>
            Analyze your
            <span> project.</span>
          </h2>
          <p>
            Upload a ZIP archive and let VulnSight AI examine its
            dependencies and code context.
          </p>
        </div>

        <div className="upload-panel">
          <div className="upload-icon">↑</div>

          <h3>Upload your project</h3>
          <p>Select a ZIP archive containing your source code.</p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={handleFileChange}
            hidden
          />

          <button
            className="upload-button"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
          >
            Choose ZIP file
          </button>

          {selectedFile && (
            <div className="selected-file">
              <span>◇</span>
              <span>{selectedFile.name}</span>
              <small>{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</small>
            </div>
          )}

          <button
            className="scan-button"
            type="button"
            onClick={handleScan}
            disabled={!selectedFile || loading}
          >
            {loading ? 'Analyzing...' : 'Start Security Analysis'}
            {!loading && <span>↗</span>}
          </button>

          {status && <p className="scan-status">{status}</p>}
          {error && <p className="scan-error">{error}</p>}
        </div>
                {results && (
          <div className="results-panel dashboard-panel">
            <div className="dashboard-layout">
              <aside className="dashboard-sidebar">
                <div className="dashboard-brand">
                  <span className="dashboard-brand-mark">◇</span>
                  <span>VulnSight <b>AI</b></span>
                </div>

                <div className="sidebar-caption">WORKSPACE</div>

                <a className="sidebar-link active" href="#dashboard-overview">
                  <span>▦</span> Overview
                </a>

                <a className="sidebar-link" href="#dashboard-findings">
                  <span>⌕</span> Vulnerabilities
                </a>

                <a className="sidebar-link" href="#dashboard-context">
                  <span>◎</span> Context analysis
                </a>

                <div className="sidebar-bottom">
                  <span className="sidebar-caption">SCAN STATUS</span>
                  <div className="sidebar-status">
                    <i /> Analysis completed
                  </div>
                </div>
              </aside>

              <div className="dashboard-main" id="dashboard-overview">
                <div className="dashboard-topbar">
                  <div>
                    <span className="dashboard-kicker">
                      SECURITY WORKSPACE / SCAN REPORT
                    </span>
                    <h3>Project overview</h3>
                  </div>

                  <a href="#scanner" className="dashboard-new-scan">
                    ＋ New scan
                  </a>
                </div>

                <div className="dashboard-project-row">
                  <div className="project-file-icon">ZIP</div>

                  <div className="project-file-info">
                    <strong>{selectedFile?.name || 'Scanned project'}</strong>
                    <span>Dependency and code-context analysis</span>
                  </div>

                  <span className="dashboard-complete">
                    <i /> Completed
                  </span>
                </div>

                <div className="dashboard-stat-grid">
                  <article className="dashboard-stat">
                    <span>Dependencies analyzed</span>
                    <strong>{dependencyCount}</strong>
                    <small>Packages detected in project</small>
                  </article>

                  <article className="dashboard-stat">
                    <span>Vulnerabilities found</span>
                    <strong>{vulnerabilities.length}</strong>
                    <small>Known security advisories</small>
                  </article>

                  <article className="dashboard-stat">
                    <span>Average contextual risk</span>
                    <strong>
                      {averageRisk !== null ? averageRisk : '—'}
                      <em>{averageRisk !== null ? '/100' : ''}</em>
                    </strong>
                    <small>VulnSight prioritization score</small>
                  </article>
                </div>

                <div className="dashboard-content-grid">
                  <section className="dashboard-card risk-overview-card">
                    <div className="dashboard-card-heading">
                      <div>
                        <span className="dashboard-kicker">RISK OVERVIEW</span>
                        <h4>Contextual assessment</h4>
                      </div>
                      <span className="dashboard-card-icon">◈</span>
                    </div>

                    <div className="risk-overview-body">
                      <div
                        className="risk-ring"
                        style={{
                          '--risk-value': `${Math.max(
                            0,
                            Math.min(100, Number(averageRisk) || 0)
                          )}%`
                        }}
                      >
                        <div>
                          <strong>
                            {averageRisk !== null ? averageRisk : '—'}
                          </strong>
                          <span>AVG. SCORE</span>
                        </div>
                      </div>

                      <div className="risk-legend">
                        <div>
                          <i className="legend-dot critical" />
                          <span>Critical</span>
                          <b>
                            {risks.filter(
                              (r) => String(r.risk_level || '').toLowerCase() === 'critical'
                            ).length}
                          </b>
                        </div>

                        <div>
                          <i className="legend-dot high" />
                          <span>High</span>
                          <b>
                            {risks.filter(
                              (r) => String(r.risk_level || '').toLowerCase() === 'high'
                            ).length}
                          </b>
                        </div>

                        <div>
                          <i className="legend-dot medium" />
                          <span>Medium</span>
                          <b>
                            {risks.filter(
                              (r) => String(r.risk_level || '').toLowerCase() === 'medium'
                            ).length}
                          </b>
                        </div>

                        <div>
                          <i className="legend-dot low" />
                          <span>Low / unrated</span>
                          <b>
                            {risks.filter(
                              (r) =>
                                ['low', 'unrated'].includes(
                                  String(r.risk_level || '').toLowerCase()
                                )
                            ).length}
                          </b>
                        </div>
                      </div>
                    </div>

                    <p className="dashboard-note">
                      The contextual score combines advisory severity with
                      the code evidence detected by the scanner. It is a
                      prioritization heuristic, not an official CVSS score.
                    </p>
                  </section>

                  <section className="dashboard-card scan-summary-card">
                    <div className="dashboard-card-heading">
                      <div>
                        <span className="dashboard-kicker">SCAN SUMMARY</span>
                        <h4>Analysis snapshot</h4>
                      </div>
                      <span className="dashboard-card-icon">⌁</span>
                    </div>

                    <div className="summary-row">
                      <span>Scan result</span>
                      <b className="summary-success">Completed</b>
                    </div>

                    <div className="summary-row">
                      <span>Dependency count</span>
                      <b>{dependencyCount}</b>
                    </div>

                    <div className="summary-row">
                      <span>Advisories returned</span>
                      <b>{vulnerabilities.length}</b>
                    </div>

                    <div className="summary-row">
                      <span>Context records</span>
                      <b>{risks.length}</b>
                    </div>
                  </section>
                </div>

                <section
                  className="dashboard-card dashboard-findings"
                  id="dashboard-findings"
                >
                  <div className="dashboard-card-heading findings-heading-row">
                    <div>
                      <span className="dashboard-kicker">DETECTED ISSUES</span>
                      <h4>Vulnerability findings</h4>
                      <p>
                        Known advisories matched against the detected project
                        dependencies.
                      </p>
                    </div>

                    <span className="findings-count">
                      {vulnerabilities.length} findings
                    </span>
                  </div>

                  {vulnerabilities.length === 0 ? (
                    <p className="empty-results">
                      No vulnerability records were returned by the scan.
                    </p>
                  ) : (
                    <div className="findings-table-wrap">
                      <table className="findings-table">
                        <thead>
                          <tr>
                            <th>ADVISORY</th>
                            <th>PACKAGE</th>
                            <th>CVSS</th>
                            <th>CONTEXTUAL RISK</th>
                            <th>LEVEL</th>
                          </tr>
                        </thead>

                        <tbody>
                          {vulnerabilities.map((item, index) => {
                            const risk = risks.find(
                              (entry) => entry.vulnerability_id === item.id
                            )

                            const score = risk?.cvss?.cvss_score
                            const level = risk?.risk_level || 'Unrated'

                            return (
                              <tr
                                key={item.id || index}
                                className={
                                  activeFinding === index
                                    ? 'selected-finding-row'
                                    : ''
                                }
                                onClick={() => setActiveFinding(index)}
                              >
                                <td>
                                  <strong>
                                    {getValue(
                                      item,
                                      ['id', 'vulnerability_id'],
                                      'Unknown ID'
                                    )}
                                  </strong>
                                  <small>
                                    {getValue(item, ['summary'], 'Security advisory')}
                                  </small>
                                </td>

                                <td>
                                  <b>
                                    {getValue(item, ['package_name'], 'Unknown')}
                                  </b>
                                  <small>
                                    v{getValue(item, ['package_version'], '—')}
                                  </small>
                                </td>

                                <td>{score ?? 'N/A'}</td>

                                <td>
                                  {risk?.risk_score ?? 'N/A'}
                                  <small>/ 100</small>
                                </td>

                                <td>
                                  <span
                                    className={`risk-pill ${String(level).toLowerCase()}`}
                                  >
                                    {level}
                                  </span>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {vulnerabilities.length > 0 && (() => {
                  const item = vulnerabilities[
                    Math.min(activeFinding, vulnerabilities.length - 1)
                  ]

                  const risk = risks.find(
                    (entry) => entry.vulnerability_id === item.id
                  )

                  return (
                    <section
                      className="dashboard-card finding-detail"
                      id="dashboard-context"
                    >
                      <div className="dashboard-card-heading">
                        <div>
                          <span className="dashboard-kicker">FINDING DETAILS</span>
                          <h4>
                            {getValue(item, ['id'], 'Security finding')}
                          </h4>
                        </div>

                        <span
                          className={`risk-pill ${String(
                            risk?.risk_level || 'unrated'
                          ).toLowerCase()}`}
                        >
                          {risk?.risk_level || 'Unrated'}
                        </span>
                      </div>

                      <h5>
                        {getValue(
                          item,
                          ['summary', 'title'],
                          'Security vulnerability'
                        )}
                      </h5>

                      <p className="finding-description">
                        {getValue(
                          item,
                          ['details', 'description'],
                          'No additional advisory details available.'
                        )}
                      </p>

                      <div className="detail-grid">
                        <div>
                          <span>Package</span>
                          <b>
                            {getValue(item, ['package_name'], 'Unknown')}
                          </b>
                        </div>

                        <div>
                          <span>Installed version</span>
                          <b>
                            {getValue(item, ['package_version'], 'Unknown')}
                          </b>
                        </div>

                        <div>
                          <span>CVSS score</span>
                          <b>{risk?.cvss?.cvss_score ?? 'N/A'}</b>
                        </div>

                        <div>
                          <span>Contextual risk score</span>
                          <b>{risk?.risk_score ?? 'N/A'}</b>
                        </div>
                      </div>

                      <div className="context-evidence">
                        <span className="evidence-dot" />
                        <div>
                          <b>Context status</b>
                          <p>
                            {getValue(
                              risk,
                              ['validation_status', 'context_status'],
                              'Context evidence not available'
                            )}
                          </p>
                        </div>
                      </div>

                      <p className="dashboard-note">
                        Context status reflects patterns detected by the
                        current source-code analyzer. It should be reviewed
                        with the referenced code before making a security
                        decision.
                      </p>
                    </section>
                  )
                })()}

                <details className="raw-results dashboard-raw-results">
                  <summary>View complete analysis response</summary>
                  <pre>{JSON.stringify(results, null, 2)}</pre>
                </details>
              </div>
            </div>
          </div>
        )}
      </section>

      <footer className="site-footer" id="about">
        <a href="#home" className="brand">
          <span className="brand-mark">◇</span>
          <span>VulnSight <span className="brand-ai">AI</span></span>
        </a>

        <span>See beyond vulnerabilities.</span>
        <span>© 2027 VulnSight AI</span>
      </footer>
    </main>
  )
}

export default App