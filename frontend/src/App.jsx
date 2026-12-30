
import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './App.css'

gsap.registerPlugin(ScrollTrigger)

function Shield() {
  return (
    <svg
      className="shield-svg"
      viewBox="0 0 360 390"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="VulnSight AI security shield"
      role="img"
    >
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

        <linearGradient id="keyFill" x1="180" y1="145" x2="180" y2="250">
          <stop stopColor="#171020" />
          <stop offset="1" stopColor="#09070f" />
        </linearGradient>

        <filter id="shieldGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
      </defs>

      <path
        d="M180 24 L315 88 L302 216 Q286 315 180 370 Q74 315 58 216 L45 88 Z"
        fill="#8b5cf6"
        opacity=".25"
        filter="url(#shieldGlow)"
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

      <circle cx="180" cy="172" r="34" fill="url(#keyFill)" />
      <path d="M160 198 H200 L207 260 H153 Z" fill="url(#keyFill)" />
    </svg>
  )
}

function App() {
  const processRef = useRef(null)

  useLayoutEffect(() => {
    const section = processRef.current

    if (!section) return

    const ctx = gsap.context(() => {
      const line = section.querySelector('.story-line')
      const node = section.querySelector('.story-node')
      const card = section.querySelector('.story-card')
      const shell = section.querySelector('.story-object')

      if (!line || !node || !card || !shell) return

      gsap.set(node, { autoAlpha: 0, scale: 0.7 })
      gsap.set(card, { autoAlpha: 0, scale: 0.8 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=3000',
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })

      // 1. Kod satırı görünür
      tl.fromTo(
        shell,
        { width: 520, height: 76, rotation: -4, y: 35 },
        { width: 520, height: 76, rotation: -4, y: 0, duration: 1 }
      )

      // 2. Kod satırı düğüme dönüşür
      tl.to(shell, {
        width: 190,
        height: 110,
        rotation: 0,
        borderRadius: 22,
        duration: 1.5,
        ease: 'power2.inOut',
      })

      tl.to(
        line,
        {
          autoAlpha: 0,
          scale: 0.7,
          duration: 0.5,
        },
        '<'
      )

      tl.to(
        node,
        {
          autoAlpha: 1,
          scale: 1,
          duration: 0.7,
        },
        '<0.2'
      )

      // 3. Düğüm risk kartına dönüşür
      tl.to(shell, {
        width: 480,
        height: 230,
        borderRadius: 16,
        rotation: 0,
        duration: 1.5,
        ease: 'power2.inOut',
      })

      tl.to(
        node,
        {
          autoAlpha: 0,
          scale: 0.7,
          duration: 0.5,
        },
        '<'
      )

      tl.to(
        card,
        {
          autoAlpha: 1,
          scale: 1,
          duration: 0.7,
        },
        '<0.2'
      )
    }, section)

    return () => ctx.revert()
  }, [])

  return (
    <main>
      <section className="hero-section" id="home">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />

        <header className="navbar">
          <a href="#home" className="brand">
            <span className="brand-mark">
              <svg viewBox="0 0 32 32" fill="none">
                <path
                  d="M16 3L27 8V16C27 23 22 27 16 30C10 27 5 23 5 16V8L16 3Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M11 16L14.5 19.5L21.5 12.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>VulnSight <span className="brand-ai">AI</span></span>
          </a>

          <nav className="nav-links">
            <a href="#product">Product</a>
            <a href="#technology">Technology</a>
            <a href="#about">About</a>
          </nav>

          <a href="#product" className="nav-cta">
            Get Started <span>↗</span>
          </a>
        </header>

        <div className="hero-content">
          <div className="eyebrow">
            <span className="status-dot" />
            INTELLIGENT SECURITY ANALYSIS
          </div>

          <h1>
            See beyond
            <span>vulnerabilities.</span>
          </h1>

          <p className="hero-description">
            Not every vulnerability is a real threat.
            Understand the risk behind your code with
            context-aware security intelligence.
          </p>

          <a href="#product" className="primary-button">
            Explore the platform <span>↗</span>
          </a>
        </div>

        <div className="shield-stage">
          <div className="grid-floor" />
          <div className="particles">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="shield-light" />
          <div className="shield">
            <Shield />
          </div>
          <div className="light-horizon" />
        </div>

        <a className="scroll-indicator" href="#product">
          <span>SCROLL TO EXPLORE</span>
          <span className="scroll-line" />
        </a>

        <div className="hero-footer">
          <span>CONTEXT-AWARE SECURITY</span>
          <span>BUILT TO SEE WHAT OTHERS MISS</span>
        </div>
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

      <footer className="site-footer" id="about">
        <a href="#home" className="brand">
          <span className="brand-mark">◇</span>
          <span>VulnSight <span className="brand-ai">AI</span></span>
        </a>

        <span>See beyond vulnerabilities.</span>
        <span>© 2026 VulnSight AI</span>
      </footer>
    </main>
  )
}

export default App
