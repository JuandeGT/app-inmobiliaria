import { useEffect, useRef, useState } from 'react'
import {
  motion,
  useInView,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
  AnimatePresence,
} from 'framer-motion'
import Lenis from 'lenis'
import { Phone, MapPin, Globe, ChevronRight, ArrowRight, X } from 'lucide-react'
import '@google/model-viewer'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'

// Fix Leaflet default icon path (webpack/vite asset issue)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)['_getIconUrl']
L.Icon.Default.mergeOptions({ iconUrl: '', shadowUrl: '', iconRetinaUrl: '' })

// ─── Easing constants ──────────────────────────────────────────────────────────
const EXPO_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]
const SMOOTH_OUT: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94]

// ─── Lenis smooth scroll ───────────────────────────────────────────────────────
function useSmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.3,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })

    let rafId: number
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [])
}

// ─── FadeIn with mask reveal ───────────────────────────────────────────────────
function FadeIn({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 36 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 36 }}
      transition={{ duration: 0.85, delay, ease: EXPO_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Mask reveal — for headlines (text appears from behind a clip line)
function RevealText({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div
        initial={{ y: '105%', opacity: 0 }}
        animate={inView ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
        transition={{ duration: 1, delay, ease: EXPO_OUT }}
      >
        {children}
      </motion.div>
    </div>
  )
}

// ─── MagneticButton — cursor-attracted spring button ──────────────────────────
function MagneticButton({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const x = useSpring(mx, { type: 'spring', stiffness: 180, damping: 22, mass: 0.6 } as Parameters<typeof useSpring>[1])
  const y = useSpring(my, { type: 'spring', stiffness: 180, damping: 22, mass: 0.6 } as Parameters<typeof useSpring>[1])

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (!el) return
    const { left, top, width, height } = el.getBoundingClientRect()
    mx.set((e.clientX - left - width / 2) * 0.3)
    my.set((e.clientY - top - height / 2) * 0.3)
  }

  const handleMouseLeave = () => {
    mx.set(0)
    my.set(0)
  }

  return (
    <motion.button
      ref={ref}
      style={{ x, y }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={className}
    >
      {children}
    </motion.button>
  )
}

// ─── Mapa: datos de proyectos ─────────────────────────────────────────────────
const PROJECTS = [
  {
    name: 'Teatro 25',
    year: 1998,
    desc: 'Nuestras oficinas se encuentran aquí desde su construcción, en pleno corazón de Alicante. Otorga nombre a una de las empresas del grupo.',
    coords: [38.3444, -0.4852] as [number, number],
    img: '/mapa-teatro.jpg',
  },
  {
    name: 'Náutico',
    year: 1976,
    desc: 'Estupendo edificio de apartamentos en la Playa de San Juan, con una inmejorable situación y maravillosas vistas al mar.',
    coords: [38.3719, -0.4131] as [number, number],
    img: '/mapa-nautico.jpg',
  },
  {
    name: 'General Marvá 6',
    year: 1997,
    desc: 'A un paso de la mítica plaza de los Luceros, esta construcción se encuentra en un enclave privilegiado del centro.',
    coords: [38.3468, -0.4912] as [number, number],
    img: '/mapa-marva.jpg',
  },
  {
    name: 'Edicabo',
    year: 1999,
    desc: 'Urbanización de bungalows en Cabo Huertas. Destaca por su tranquilidad y sus amplias zonas comunes.',
    coords: [38.3581, -0.4228] as [number, number],
    img: '/mapa-edicabo.jpg',
  },
  {
    name: 'Alfonso El Sabio, 4',
    year: 1970,
    desc: 'Al lado del mercado central, en una de las avenidas más emblemáticas y transitadas de la ciudad.',
    coords: [38.3465, -0.4867] as [number, number],
    img: '/mapa-alfonso.jpg',
  },
  {
    name: 'Rafael Altamira',
    year: 1943,
    desc: 'En una de las zonas más emblemáticas, calle Altamira esquina a Rambla. 6 alturas, ático y sobreático.',
    coords: [38.3452, -0.4835] as [number, number],
    img: '/mapa-altamira.jpg',
  },
  {
    name: 'Entreplayas',
    year: 1976,
    desc: 'Residencial de 11.164 m² ubicado en Av. Condomina, entre las playas de la Albufereta y San Juan.',
    coords: [38.3667, -0.4411] as [number, number],
    img: '/mapa-entreplayas.jpg',
  },
  {
    name: 'La Austriaca',
    year: 1981,
    desc: 'Imponente edificio en la Rambla de Méndez Núñez 37 con una cúspide triangular diferenciadora.',
    coords: [38.3461, -0.4845] as [number, number],
    img: '/mapa-austriaca.jpg',
  },
  {
    name: 'Alemania',
    year: 1990,
    desc: 'Ubicado en el centro, a cinco minutos a pie de la zona comercial de Maisonave.',
    coords: [38.3435, -0.4895] as [number, number],
    img: '/mapa-alemania.jpg',
  },
  {
    name: 'Castaños',
    year: 2004,
    desc: 'En plena calle Castaños, enclave privilegiado dada su proximidad al Teatro Principal.',
    coords: [38.3458, -0.4849] as [number, number],
    img: '/mapa-castanos.jpg',
  },
] as const

type Project = (typeof PROJECTS)[number]

// Custom red dot marker (normal + active)
function getDotIcon(active: boolean) {
  const size = active ? 24 : 18
  const anchor = size / 2
  return new L.DivIcon({
    className: '',
    html: `<div class="${active ? 'marker-dot-active' : 'marker-dot'}" style="
      width:${size}px;height:${size}px;
      background:#E32B2B;
      border-radius:50%;
      border:${active ? '3px' : '2.5px'} solid #fff;
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [anchor, anchor],
  })
}

// Smoothly fly to clicked marker
function FlyTo({ coords }: { coords: [number, number] }) {
  const map = useMap()
  useEffect(() => { map.flyTo(coords, map.getZoom(), { duration: 0.8 }) }, [coords, map])
  return null
}

// ─── Sección Mapa ─────────────────────────────────────────────────────────────
function MapaHuella() {
  const [active, setActive] = useState<Project | null>(null)

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <FadeIn className="text-center mb-10">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B] mb-4">
            <span className="w-6 h-px bg-[#E32B2B]" />
            Nuestra huella
            <span className="w-6 h-px bg-[#E32B2B]" />
          </span>
          <RevealText delay={0.05}>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#1D1D1F] mt-2 mb-4">
              Nuestra Huella en Alicante
            </h2>
          </RevealText>
          <p className="text-[#86868B] text-lg max-w-2xl mx-auto leading-relaxed">
            Más de cinco décadas construyendo historia en la ciudad. Haz click en cualquier marcador para conocer cada proyecto.
          </p>
        </FadeIn>

        {/* Map wrapper — relative so the card overlay works */}
        <FadeIn delay={0.15}>
          <div className="relative rounded-2xl overflow-hidden shadow-md shadow-gray-200 border border-gray-100" style={{ height: '520px' }}>
            <MapContainer
              center={[38.355, -0.452]}
              zoom={12}
              scrollWheelZoom={true}
              style={{ width: '100%', height: '100%' }}
              zoomControl={true}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                maxZoom={19}
              />

              {active && <FlyTo coords={active.coords} />}

              {PROJECTS.map((project) => (
                <Marker
                  key={project.name}
                  position={project.coords}
                  icon={getDotIcon(active?.name === project.name)}
                  eventHandlers={{ click: () => setActive(project) }}
                />
              ))}
            </MapContainer>

            {/* Floating project card — Framer Motion overlay */}
            <AnimatePresence>
              {active && (
                <motion.div
                  key={active.name}
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.97 }}
                  transition={{ type: 'spring', damping: 22, stiffness: 280, mass: 0.6 }}
                  className="absolute bottom-5 left-5 z-[1000] w-72 sm:w-80"
                  style={{
                    background: 'rgba(255,255,255,0.82)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255,255,255,0.7)',
                    borderRadius: '20px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
                  }}
                >
                  {/* Close */}
                  <button
                    onClick={() => setActive(null)}
                    className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full flex items-center justify-center bg-black/40 hover:bg-black/60 transition-colors"
                    aria-label="Cerrar"
                  >
                    <X size={14} className="text-white" />
                  </button>

                  {/* Image */}
                  <div className="overflow-hidden rounded-t-[20px] aspect-[16/9]">
                    <img
                      src={active.img}
                      alt={active.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none'
                      }}
                    />
                  </div>

                  {/* Info */}
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-sm font-bold text-[#1D1D1F]">{active.name}</h3>
                      <span className="text-xs font-semibold text-[#E32B2B] bg-red-50 px-2 py-0.5 rounded-full">
                        {active.year}
                      </span>
                    </div>
                    <p className="text-xs text-[#86868B] leading-relaxed">{active.desc}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}

// ─── Header ───────────────────────────────────────────────────────────────────
function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled ? 'shadow-sm' : ''
      }`}
    >
      {/* Top bar */}
      <div className="bg-[#1D1D1F] text-white text-xs py-2 px-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <a
            href="tel:+34965209133"
            className="flex items-center gap-1.5 hover:text-gray-300 transition-colors"
          >
            <Phone size={11} />
            <span>96 520 91 33</span>
          </a>
          <span className="text-gray-500 hidden sm:block">|</span>
          <a
            href="https://maps.google.com/?q=C.+del+Teatro+25+03001+Alicante"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 hover:text-gray-300 transition-colors"
          >
            <MapPin size={11} />
            <span>C. del Teatro, 25, 03001 Alicante</span>
          </a>
        </div>
        <button className="flex items-center gap-1 hover:text-gray-300 transition-colors">
          <Globe size={11} />
          <span>EN</span>
        </button>
      </div>

      {/* Main navbar */}
      <nav
        className={`backdrop-blur-xl transition-all duration-500 ${
          scrolled
            ? 'bg-white/80 border-b border-gray-100/80'
            : 'bg-white/60'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <a href="/" aria-label="EDI Grupo Inmobiliario">
            <img
              src="/logoEntero.png"
              alt="EDI Grupo Inmobiliario"
              className="h-10 w-auto object-contain"
            />
          </a>

          <ul className="hidden md:flex items-center gap-8">
            {['Empresa', 'Inmuebles', 'Nuevas promociones', 'Contacto'].map(
              (item) => (
                <li key={item}>
                  <a
                    href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}
                    className="text-sm font-medium text-[#1D1D1F] hover:text-[#E32B2B] transition-colors duration-200"
                  >
                    {item}
                  </a>
                </li>
              )
            )}
          </ul>

          <button
            className="md:hidden flex flex-col gap-1.5 p-2"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Abrir menú"
          >
            <span
              className={`block w-5 h-0.5 bg-[#1D1D1F] transition-all duration-300 ${
                menuOpen ? 'rotate-45 translate-y-2' : ''
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1D1D1F] transition-all duration-300 ${
                menuOpen ? 'opacity-0' : ''
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1D1D1F] transition-all duration-300 ${
                menuOpen ? '-rotate-45 -translate-y-2' : ''
              }`}
            />
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-white/95 backdrop-blur-xl border-t border-gray-100 px-4 pb-4">
            {['Empresa', 'Inmuebles', 'Nuevas promociones', 'Contacto'].map(
              (item) => (
                <a
                  key={item}
                  href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}
                  className="block py-3 text-sm font-medium text-[#1D1D1F] hover:text-[#E32B2B] border-b border-gray-50 transition-colors"
                  onClick={() => setMenuOpen(false)}
                >
                  {item}
                </a>
              )
            )}
          </div>
        )}
      </nav>
    </header>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────
function Hero() {
  const heroRef = useRef(null)

  // Scroll-driven parallax: track progress from hero top to bottom leaving viewport
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })

  // Text drifts up slower → feels heavier / background
  const rawTextY = useTransform(scrollYProgress, [0, 1], [0, -70])
  // Model drifts up faster → feels closer / foreground
  const rawModelY = useTransform(scrollYProgress, [0, 1], [0, -130])

  const textY = useSpring(rawTextY, { stiffness: 80, damping: 20, mass: 0.5 })
  const modelY = useSpring(rawModelY, { stiffness: 80, damping: 20, mass: 0.5 })

  return (
    <section
      ref={heroRef}
      className="min-h-screen flex items-center pt-28 pb-16 px-4 sm:px-6 lg:px-8 bg-[#FAFAFA] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">

        {/* Text — parallax layer (slower) */}
        <motion.div
          style={{ y: textY }}
          className="flex flex-col gap-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: SMOOTH_OUT }}
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B] mb-2">
              <span className="w-6 h-px bg-[#E32B2B]" />
              Más de 50 años en Alicante
            </span>
          </motion.div>

          <div className="overflow-hidden">
            <motion.h1
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ duration: 1, delay: 0.25, ease: EXPO_OUT }}
              className="text-4xl sm:text-5xl lg:text-[3.25rem] font-bold leading-[1.1] tracking-tight text-[#1D1D1F]"
            >
              La tranquilidad de saber que vas a encontrar{' '}
              <span className="text-[#E32B2B]">lo que buscas.</span>
            </motion.h1>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.45, ease: EXPO_OUT }}
            className="text-lg text-[#86868B] leading-relaxed max-w-xl"
          >
            Porque llevamos más de 50 años trabajando en Alicante, conocemos
            cada rincón, cada oportunidad y cada vivienda que merece la pena.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.6, ease: EXPO_OUT }}
            className="flex flex-col sm:flex-row gap-4 pt-2"
          >
            <a
              href="#inmuebles"
              className="inline-flex items-center justify-center gap-2 bg-[#E32B2B] text-white text-sm font-semibold px-7 py-3.5 rounded-full hover:bg-[#c82323] transition-all duration-200 hover:shadow-lg hover:shadow-red-200 active:scale-95"
            >
              Ver propiedades
              <ArrowRight size={16} />
            </a>
            <a
              href="#empresa"
              className="inline-flex items-center justify-center gap-2 bg-transparent text-[#1D1D1F] text-sm font-semibold px-7 py-3.5 rounded-full border border-gray-200 hover:border-gray-400 transition-all duration-200 active:scale-95"
            >
              Conocer más
              <ChevronRight size={16} />
            </a>
          </motion.div>
        </motion.div>

        {/* 3D Model — parallax layer (faster) + build-up entrance */}
        <motion.div
          style={{ y: modelY }}
          className="relative h-[420px] sm:h-[520px] lg:h-[600px]"
        >
          {/* Build-up spring: drops in and settles with weight */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 0, y: 60 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              type: 'spring',
              damping: 10,
              stiffness: 80,
              mass: 1.4,
              delay: 0.2,
            }}
          >
            <div className="w-full h-full rounded-3xl bg-gradient-to-br from-gray-100 to-gray-50 shadow-xl shadow-gray-200/60">
              {/* @ts-ignore */}
              <model-viewer
                src="/modelo.glb"
                alt="Modelo 3D EDI Grupo Inmobiliario"
                auto-rotate
                auto-rotate-delay="0"
                rotation-per-second="30deg"
                disable-zoom
                camera-orbit="45deg 60deg auto"
                shadow-intensity="0.8"
                exposure="1.1"
                style={{ width: '100%', height: '100%', borderRadius: '1.5rem' }}
              />
            </div>
          </motion.div>

          {/* Static glow */}
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-3/4 h-12 bg-[#E32B2B]/10 blur-2xl rounded-full" />
        </motion.div>
      </div>
    </section>
  )
}

// ─── Nuestra Esencia ──────────────────────────────────────────────────────────
function Esencia() {
  const stats = [
    { value: '+50', label: 'Años de experiencia' },
    { value: '+500', label: 'Familias asesoradas' },
    { value: '100%', label: 'Compromiso contigo' },
  ]

  return (
    <section id="empresa" className="py-28 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-4xl mx-auto text-center">
        <FadeIn>
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B] mb-6">
            <span className="w-6 h-px bg-[#E32B2B]" />
            Nuestra esencia
            <span className="w-6 h-px bg-[#E32B2B]" />
          </span>
        </FadeIn>

        <RevealText delay={0.1}>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#1D1D1F] leading-tight mb-8">
            Tratamos cada vivienda como si{' '}
            <span className="text-[#86868B] font-light italic">
              fuéramos a vivir
            </span>{' '}
            nosotros en ella.
          </h2>
        </RevealText>

        <FadeIn delay={0.2}>
          <p className="text-xl text-[#86868B] leading-relaxed">
            En EDI Grupo Inmobiliario buscamos confort, materiales duraderos,
            una buena ubicación y la mejor relación calidad-precio. Y lo que
            queremos para nosotros, lo queremos para ti.
          </p>
        </FadeIn>

        {/* Stats — staggered individually */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-8">
          {stats.map(({ value, label }, i) => (
            <FadeIn key={label} delay={0.3 + i * 0.12}>
              <div className="flex flex-col items-center gap-2">
                <span className="text-4xl font-bold text-[#1D1D1F] tracking-tight">
                  {value}
                </span>
                <span className="text-sm text-[#86868B] font-medium">{label}</span>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Alicante ─────────────────────────────────────────────────────────────────
function Alicante() {
  const sectionRef = useRef(null)

  // Parallax: track section as it travels through viewport
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  })

  // Image moves slightly upward as section scrolls → "window onto Alicante" feel
  const rawImageY = useTransform(scrollYProgress, [0, 1], ['6%', '-6%'])
  const imageY = useSpring(rawImageY, { stiffness: 60, damping: 18, mass: 0.5 })

  return (
    <section ref={sectionRef} className="py-24 px-4 sm:px-6 lg:px-8 bg-[#FAFAFA]">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

          {/* Image with parallax — overflow hidden acts as the "window frame" */}
          <FadeIn className="order-2 lg:order-1">
            <div className="relative">
              <div className="overflow-hidden rounded-2xl shadow-lg shadow-gray-200 h-[380px] sm:h-[480px]">
                <motion.img
                  src="/alicante-vista.png"
                  alt="Vista de Alicante"
                  style={{ y: imageY }}
                  className="w-full h-[115%] object-cover"
                />
              </div>
              {/* Badge */}
              <div className="absolute -bottom-4 -right-4 bg-white rounded-2xl shadow-lg shadow-gray-200 px-5 py-4 flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-[#E32B2B] animate-pulse" />
                <span className="text-xs font-semibold text-[#1D1D1F]">
                  Ciudad de referencia en España
                </span>
              </div>
            </div>
          </FadeIn>

          {/* Text */}
          <div className="order-1 lg:order-2 flex flex-col gap-6">
            <FadeIn>
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B]">
                <span className="w-6 h-px bg-[#E32B2B]" />
                Alicante
              </span>
            </FadeIn>

            <RevealText delay={0.1}>
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#1D1D1F] leading-tight">
                Donde todo el mundo{' '}
                <span className="text-[#E32B2B]">quiere estar.</span>
              </h2>
            </RevealText>

            <FadeIn delay={0.2}>
              <p className="text-[#86868B] text-lg leading-relaxed">
                Alicante se ha convertido en una de las capitales de provincia
                de referencia en nuestro país. Turismo, gastronomía y calidad
                de vida... Nosotros te ayudamos a tomar la mejor decisión.
              </p>
            </FadeIn>

            <FadeIn delay={0.3}>
              <ul className="flex flex-col gap-3 mt-2">
                {[
                  'Clima mediterráneo excepcional',
                  'Gastronomía y cultura de primer nivel',
                  'Mercado inmobiliario en crecimiento',
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 text-sm text-[#1D1D1F] font-medium"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#E32B2B]/10 flex items-center justify-center flex-shrink-0">
                      <ChevronRight size={12} className="text-[#E32B2B]" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── Propiedades ──────────────────────────────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay: i * 0.15, ease: EXPO_OUT },
  }),
}

function Propiedades() {
  const gridRef = useRef(null)
  const inView = useInView(gridRef, { once: true, margin: '-80px' })

  const properties = [
    {
      img: '/propiedad-1.png',
      type: 'Apartamento',
      location: 'Centro, Alicante',
      price: 'Consultar precio',
      beds: 3,
      baths: 2,
      sqm: 95,
    },
    {
      img: '/propiedad-2.jpg',
      type: 'Vivienda',
      location: 'Playa de San Juan',
      price: 'Consultar precio',
      beds: 4,
      baths: 2,
      sqm: 130,
    },
    {
      img: '/promocion.jpg',
      type: 'Nueva Promoción',
      location: 'Alicante Norte',
      price: 'Preventa',
      beds: 2,
      baths: 1,
      sqm: 75,
      badge: 'Nuevo',
    },
  ]

  return (
    <section id="inmuebles" className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        <FadeIn className="text-center mb-14">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B] mb-4">
            <span className="w-6 h-px bg-[#E32B2B]" />
            Inmuebles
            <span className="w-6 h-px bg-[#E32B2B]" />
          </span>
          <div className="overflow-hidden">
            <RevealText delay={0.05}>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#1D1D1F] mt-2 mb-4">
                Propiedades
              </h2>
            </RevealText>
          </div>
          <p className="text-[#86868B] text-lg max-w-2xl mx-auto leading-relaxed">
            En EDI Grupo Inmobiliario damos especial importancia a dos factores
            clave: la{' '}
            <strong className="text-[#1D1D1F] font-semibold">facilidad</strong>{' '}
            para encontrar tu hogar y el{' '}
            <strong className="text-[#1D1D1F] font-semibold">entorno</strong>{' '}
            que lo rodea.
          </p>
        </FadeIn>

        {/* Staggered card grid */}
        <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((prop, i) => (
            <motion.div
              key={prop.type + i}
              custom={i}
              variants={cardVariants}
              initial="hidden"
              animate={inView ? 'visible' : 'hidden'}
            >
              <div className="group bg-white rounded-2xl overflow-hidden shadow-sm shadow-gray-200 hover:shadow-lg hover:shadow-gray-200/80 transition-shadow duration-300 border border-gray-100 hover:border-gray-200 h-full">
                <div className="relative overflow-hidden aspect-[4/3]">
                  <img
                    src={prop.img}
                    alt={prop.type}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {prop.badge && (
                    <span className="absolute top-3 left-3 bg-[#E32B2B] text-white text-xs font-bold px-3 py-1 rounded-full">
                      {prop.badge}
                    </span>
                  )}
                </div>

                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-xs text-[#86868B] font-medium uppercase tracking-wide mb-1">
                        {prop.type}
                      </p>
                      <p className="text-xs text-[#86868B] flex items-center gap-1">
                        <MapPin size={11} /> {prop.location}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#E32B2B] bg-red-50 px-3 py-1 rounded-full">
                      {prop.price}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-[#86868B] pt-3 border-t border-gray-50">
                    <span>{prop.beds} hab.</span>
                    <span>{prop.baths} baños</span>
                    <span>{prop.sqm} m²</span>
                  </div>

                  <MagneticButton className="mt-4 w-full text-sm font-semibold text-[#1D1D1F] border border-gray-200 rounded-xl py-2.5 hover:border-[#E32B2B] hover:text-[#E32B2B] transition-colors duration-200 cursor-pointer">
                    Ver detalles
                  </MagneticButton>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <FadeIn delay={0.2}>
          <div className="text-center mt-12">
            <a
              href="#contacto"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#86868B] hover:text-[#1D1D1F] transition-colors duration-200"
            >
              Ver todos los inmuebles
              <ArrowRight size={15} />
            </a>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}

// ─── CTA Banner ───────────────────────────────────────────────────────────────
function CTABanner() {
  return (
    <section
      id="contacto"
      className="py-24 px-4 sm:px-6 lg:px-8 bg-[#1D1D1F] overflow-hidden relative"
    >
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#E32B2B]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#E32B2B]/5 rounded-full blur-2xl translate-y-1/2 -translate-x-1/2" />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <FadeIn>
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#E32B2B] mb-6">
            <span className="w-6 h-px bg-[#E32B2B]" />
            ¿Listo para empezar?
            <span className="w-6 h-px bg-[#E32B2B]" />
          </span>
        </FadeIn>

        <RevealText delay={0.1}>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight mb-6">
            ¿Y si te dijéramos que tenemos algunas de las{' '}
            <span className="text-[#E32B2B]">mejores viviendas</span> en
            relación precio, calidad y localización?
          </h2>
        </RevealText>

        <FadeIn delay={0.2}>
          <p className="text-[#86868B] text-lg mb-10 leading-relaxed">
            Haz click justo aquí abajo y descubre todo lo que EDI Grupo
            Inmobiliario tiene para ofrecerte.
          </p>
        </FadeIn>

        <FadeIn delay={0.3}>
          <a
            href="tel:+34965209133"
            className="inline-flex items-center gap-3 bg-[#E32B2B] text-white text-base font-bold px-10 py-4 rounded-full hover:bg-[#c82323] transition-all duration-200 hover:shadow-2xl hover:shadow-red-900/40 active:scale-95"
          >
            Saber Más
            <ArrowRight size={18} />
          </a>
        </FadeIn>
      </div>
    </section>
  )
}

// ─── Footer ───────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="bg-[#1D1D1F] border-t border-white/5 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <img
          src="/logo.png"
          alt="EDI Grupo Inmobiliario"
          className="h-10 w-auto object-contain"
        />
        <p className="text-xs text-[#86868B] text-center">
          © {new Date().getFullYear()} EDI Grupo Inmobiliario. Todos los derechos
          reservados.
        </p>
        <div className="flex items-center gap-4 text-xs text-[#86868B]">
          <a href="#" className="hover:text-white transition-colors">
            Privacidad
          </a>
          <a href="#" className="hover:text-white transition-colors">
            Aviso legal
          </a>
          <a
            href="tel:+34965209133"
            className="hover:text-white transition-colors"
          >
            96 520 91 33
          </a>
        </div>
      </div>
    </footer>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  useSmoothScroll()

  return (
    <>
      <Header />
      <main>
        <Hero />
        <Esencia />
        <MapaHuella />
        <Alicante />
        <Propiedades />
        <CTABanner />
      </main>
      <Footer />
    </>
  )
}
