import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, Heart, HelpCircle, Lock, Mail, MapPin, MessageSquare, Phone, Send, ShieldAlert, Sparkles, ArrowUpRight, UserCheck, Users } from 'lucide-react';
import CircularGallery from './CircularGallery.jsx';
import LiquidChrome from './LiquidChrome.jsx';
import PillNav from './PillNav.jsx';
// The login and landing hero backgrounds were byte-identical PNGs; both now
// share the single WebP copy (photos converted from PNG at quality 80).
import campusBuildingBackground from './assets/campuscare-auth-background.webp';
import campusCareLogo from './assets/campuscare-logo.png';
import campusLawn from './assets/wmsu-campus-lawn.webp';
import engineeringBuilding from './assets/wmsu-engineering-building.webp';
import heritageBuilding from './assets/wmsu-heritage-building.webp';
import mainCampusBuilding from './assets/wmsu-main-campus-building.webp';
import registrarBuilding from './assets/wmsu-registrar-building.webp';
import studentCommunity from './assets/wmsu-student-community-palaro-2025.webp';

const campusPhotos = [
  { image: mainCampusBuilding, alt: 'A main campus building at Western Mindanao State University', text: 'A campus built around possibility' },
  { image: studentCommunity, alt: 'WMSU Gender Association students gathered at Palaro 2025', text: 'Student voices shape a stronger community' },
  { image: engineeringBuilding, alt: 'The WMSU College of Engineering building', text: 'College of Engineering' },
  { image: registrarBuilding, alt: 'The University Registrar Building at WMSU', text: 'University Registrar' },
  { image: heritageBuilding, alt: 'A heritage-style academic building surrounded by trees on campus', text: 'A familiar campus landmark' },
  { image: campusLawn, alt: 'The WMSU campus lawn and academic building', text: 'Space to grow, learn, and belong' },
];

export default function CampusCareLanding({ isAuthenticated = false, onLogin }) {
  const [contactStatus, setContactStatus] = useState('');
  const [isScrolled, setIsScrolled] = useState(() => window.scrollY > 24);
  const [isVideoInView, setIsVideoInView] = useState(false);

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const videoFrame = document.getElementById('campus-video-frame');
    if (!videoFrame) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setIsVideoInView(entry.isIntersecting && entry.intersectionRatio >= 0.4);
    }, { threshold: 0.4 });
    observer.observe(videoFrame);
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id) => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const section = document.getElementById(id);
    if (!section) return;
    const top = Math.max(0, window.scrollY + section.getBoundingClientRect().top - 112);
    section.classList.add('is-visible');
    setIsScrolled(top > 24);
    window.scrollTo({ top, behavior });
  };

  const handleContactSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const subject = String(formData.get('subject') || 'CampusCare inquiry');
    const body = [
      `Name: ${formData.get('name')}`,
      `Reply email: ${formData.get('email')}`,
      '',
      String(formData.get('message') || ''),
    ].join('\n');
    window.location.href = `mailto:osas@wmsu.edu.ph?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setContactStatus('Your email app should open with your message ready to send.');
  };

  const featureCards = [
    {
      icon: Lock,
      title: 'Official & Transparent Process',
      description: 'All submissions follow transparent institutional documentation and official grievance records to guarantee accountability and due process.',
    },
    {
      icon: Clock,
      title: 'Real-Time Ticket Tracking',
      description: 'Monitor investigation stages, desk review timestamps, and university resolution letters dynamically.',
    },
    {
      icon: UserCheck,
      title: 'Fair Institutional Process',
      description: 'Grievances are directed to the appropriate university reviewers to support impartial, fair resolution.',
    },
  ];
  const aboutCards = [
    {
      icon: HelpCircle,
      title: 'What is CampusCare?',
      description: 'Overseen by the University Ombudsman, CampusCare replaces slow paper-based grievances with secure digital tracking, structured triage, and direct communication.',
      note: 'Official WMSU Platform',
    },
    {
      icon: Lock,
      title: 'Protection for Official Complaints',
      description: 'Student rights and confidentiality are safeguarded under the WMSU Student Handbook and the Data Privacy Act of 2012 (RA 10173).',
      note: 'RA 10173 protected',
    },
    {
      icon: Clock,
      title: '48-Hour Acknowledgment',
      description: 'Follow the available case stages: Submitted, Under Review, In Progress, and Resolved.',
      note: 'Case status updates',
    },
  ];
  const communityCards = [
    {
      icon: Users,
      title: 'Empathy & Peer Solidarity',
      description: 'Find understanding, advice, and peer encouragement when facing campus challenges.',
      note: 'Peer support circles',
    },
    {
      icon: MessageSquare,
      title: 'Constructive Dialogues & Town Halls',
      description: 'Bring student feedback and university response together to help improve campus life.',
      note: 'Student and admin dialogue',
    },
    {
      icon: UserCheck,
      title: 'Student Wellness & Rights Network',
      description: 'Find guidance, wellness support, and information about student concerns.',
      note: 'Support for every student',
    },
  ];
  const tags = ['#CrimsonCares', '#NormaliteVoice', '#SafeSpacesWMSU', '#MentalWellness', '#StudentSolidarity'];
  return (
    <div className="relative min-h-screen overflow-clip bg-[#f7f8fa] font-sans text-slate-800 selection:bg-rose-100 selection:text-rose-600">
      <div
        className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center opacity-25 blur-[2px]"
        style={{
          backgroundImage: `url("${campusBuildingBackground}")`,
          maskImage: 'linear-gradient(to bottom, transparent 0%, transparent 30%, black 42%, black 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, transparent 30%, black 42%, black 100%)',
        }}
        aria-hidden="true"
      />

      <div className="landing-top-chrome" aria-hidden="true">
        <LiquidChrome
          color="#ffffff"
          speed={0.2}
          amplitude={0.3}
          detail={4}
          thickness={1}
          interactive
          frequencyX={3}
          frequencyY={3}
          depth={1}
          roughness={0.3}
          exposure={1}
          rippleStrength={1}
          rippleSize={1}
          tilt={1}
          intro
          lightMode
        />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
        <header className={`landing-header sticky top-4 z-40 flex items-center justify-between rounded-full border border-slate-200/80 bg-white/85 px-4 py-3.5 shadow-sm backdrop-blur-md sm:px-6${isScrolled ? ' is-scrolled' : ''}`}>
          <PillNav
            logo={(
              <span className="campuscare-pill-brand">
                <img src={campusCareLogo} alt="" draggable={false} />
                <span className="campuscare-pill-brand__name">CampusCare</span>
                <span className="campuscare-pill-brand__badge">SCGTS</span>
              </span>
            )}
            logoAlt="CampusCare home"
            logoHref="#top"
            items={[
              { label: 'About Us', href: '#about' },
              { label: 'Community', href: '#community' },
              { label: 'FAQ', href: '#faq' },
              { label: 'Contact', href: '#contact' },
            ]}
            defaultActiveIndex={-1}
            onItemClick={(item, _index, event) => {
              event.preventDefault();
              scrollToSection(item.href.slice(1));
            }}
            theme="light"
            layout="split"
            size="md"
            surface="none"
            itemStyle="pill"
            hoverEffect="fill"
            indicator="dot"
            highlightColor="#800020"
            highlightTextColor="#ffffff"
            bounce={0.3}
            stretch={0.5}
            collapse="auto"
            intro
            ariaLabel="CampusCare navigation"
            className="campuscare-pill-nav"
          />
          <button type="button" onClick={onLogin} className="rounded-full bg-[#800020] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#660019]">
            {isAuthenticated ? 'Open Portal' : 'Log In'}
          </button>
        </header>

        <main id="top">
          <section className="landing-hero" data-scroll-reveal>
            <div className="landing-hero__content">
              <h1 className="mb-6 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
                Your voice, our commitment.
              </h1>
              <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-600">
                A simple and secure platform for students to submit and track their complaints and concerns. Every voice matters, and every concern deserves action.
              </p>
              <div className="mb-10 flex flex-wrap items-center justify-center gap-4">
                <button type="button" onClick={onLogin} className="flex items-center gap-2 rounded-full bg-[#800020] px-6 py-3 text-sm font-medium text-white shadow-md transition-[transform,background-color,box-shadow] hover:bg-[#660019] hover:shadow-lg">
                  Submit a Concern <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => scrollToSection('about')} className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50">
                  About Us
                </button>
              </div>
            </div>
          </section>

          <section className="mb-24 grid grid-cols-1 gap-6 md:grid-cols-3" aria-label="CampusCare features">
            {featureCards.map(({ icon: Icon, title, description }, index) => (
              <article key={title} data-scroll-reveal data-interactive-card style={{ '--reveal-delay': `${index * 70}ms` }} className="rounded-2xl border border-slate-100 bg-white/85 p-6 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-md">
                <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                <h2 className="mb-2 text-sm font-bold text-slate-900">{title}</h2>
                <p className="text-xs leading-relaxed text-slate-500">{description}</p>
              </article>
            ))}
          </section>

          <section className="campus-photo-section mb-20" data-scroll-reveal aria-labelledby="campus-photo-title">
            <div className="campus-photo-heading">
              <h2 id="campus-photo-title">A campus worth speaking up for.</h2>
              <p>From the places we learn to the people who make WMSU feel like home, every Normalite deserves to be heard.</p>
            </div>
            <CircularGallery
              items={campusPhotos}
              className="campus-photo-gallery"
              font="600 30px Inter"
              bend={3}
              textColor="#71717a"
              borderRadius={0.05}
              scrollEase={0.05}
              itemSize={1}
              itemAspect={0.78}
              gap={0.26}
              wave={1}
              fadeEdges={0.12}
              shadow={0.25}
              scrollSpeed={2}
              autoScroll={0}
              snap
              grayscale={false}
              showTitles
              openOnClick
              intro
            />
          </section>

          <section className="campus-video-section" data-scroll-reveal aria-labelledby="campus-video-title">
            <div className="campus-video-heading">
              <h2 id="campus-video-title">Welcome to Western Mindanao State University!</h2>
              <p>Watch the official video from WMSU Specials.</p>
            </div>
            <div id="campus-video-frame" className="campus-video-frame">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/JoimFFEafbE?autoplay=${isVideoInView ? 1 : 0}&mute=1&playsinline=1`}
                title="Welcome to Western Mindanao State University! — WMSU Specials"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <a
              className="campus-video-link"
              href="https://www.youtube.com/watch?v=JoimFFEafbE"
              target="_blank"
              rel="noreferrer"
            >
              Open video on YouTube
            </a>
          </section>

          <section id="about" className="scroll-mt-24 py-16" data-scroll-reveal>
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Institutional Trust &amp; Mission
              </span>
              <h2 className="mb-4 text-2xl font-bold text-slate-900 sm:text-3xl">About WMSU CampusCare</h2>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Western Mindanao State University&apos;s official Student Complaint and Grievance Tracking System (SCGTS) — ensuring every Normalite has an impartial, safe, and transparent voice.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {aboutCards.map(({ icon: Icon, title, description, note }, index) => (
                <article key={title} data-scroll-reveal data-interactive-card style={{ '--reveal-delay': `${index * 70}ms` }} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white/90 p-6 shadow-sm">
                  <div>
                    <span className="mb-4 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <h3 className="mb-2 text-sm font-bold text-slate-900">{title}</h3>
                    <p className="mb-6 text-xs leading-relaxed text-slate-500">{description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-500">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {note}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="my-16 flex flex-col items-center justify-between gap-6 rounded-3xl border border-slate-200/80 bg-white/90 p-8 shadow-sm sm:p-10 md:flex-row" data-scroll-reveal>
            <div>
              <span className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Student Rights &amp; Due Process
              </span>
              <h2 className="mb-1 text-xl font-bold text-slate-900">Ready to file or track a university inquiry?</h2>
              <p className="max-w-xl text-xs text-slate-500">Sign in to submit a concern or view the status of a case you have already filed.</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <button type="button" onClick={onLogin} className="rounded-full bg-[#800020] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#660019]">Submit a Concern</button>
              <button type="button" onClick={onLogin} className="rounded-full bg-[#800020] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#660019]">Student Log In</button>
            </div>
          </section>

          <section id="community" className="scroll-mt-24 py-16" data-scroll-reveal>
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" /> Normalite Solidarity &amp; Care
              </span>
              <h2 className="mb-4 text-2xl font-bold text-slate-900 sm:text-3xl">A vibrant, caring community where every Normalite is heard.</h2>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                CampusCare connects students, peer advocates, and counselors to help build a safe, empathetic, and uplifting Western Mindanao State University.
              </p>
            </div>
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {communityCards.map(({ icon: Icon, title, description, note }, index) => (
                <article key={title} data-scroll-reveal data-interactive-card style={{ '--reveal-delay': `${index * 70}ms` }} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white/90 p-6 shadow-sm">
                  <div>
                    <span className="mb-4 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <h3 className="mb-2 text-sm font-bold text-slate-900">{title}</h3>
                    <p className="mb-6 text-xs leading-relaxed text-slate-500">{description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-500">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {note}
                  </div>
                </article>
              ))}
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 text-center shadow-sm">
              <span className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-rose-600"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> CRIMSON COMPASSION</span>
              <p className="mb-4 text-xs font-semibold text-slate-800">You are never alone on your journey at WMSU. Together, we foster empathy, respect, and mutual care.</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {tags.map((tag) => <span key={tag} className="rounded-full border border-slate-200/60 bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">{tag}</span>)}
              </div>
            </div>
          </section>

          <section id="faq" className="scroll-mt-24 py-16" data-scroll-reveal aria-labelledby="landing-faq-title">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" /> Helpful Information
              </span>
              <h2 id="landing-faq-title" className="mb-3 text-2xl font-bold text-slate-900 sm:text-3xl">Frequently Asked Questions</h2>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Quick answers about getting started, verification, and tracking a concern.
              </p>
            </div>
            <div className="mx-auto max-w-3xl divide-y divide-slate-200 rounded-2xl border border-slate-200/80 bg-white/90 px-5 shadow-sm sm:px-7">
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600">
                  What is CampusCare?
                  <ChevronDown className="h-4 w-4 shrink-0 text-rose-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pt-3 text-xs leading-relaxed text-slate-600">
                  CampusCare is WMSU&apos;s Student Complaint and Grievance Tracking System. Students can submit concerns and follow their case status through the portal.
                </p>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600">
                  Can I browse the portal before my account is fully verified?
                  <ChevronDown className="h-4 w-4 shrink-0 text-rose-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pt-3 text-xs leading-relaxed text-slate-600">
                  Yes. You can sign in and browse while verification is pending, but you cannot file a grievance until your WMSU email is verified and an administrator approves your COR.
                </p>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600">
                  How do I complete verification?
                  <ChevronDown className="h-4 w-4 shrink-0 text-rose-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pt-3 text-xs leading-relaxed text-slate-600">
                  Sign in and open Account Verification. Verify your WMSU email using the code sent to you, then upload your COR for administrator review.
                </p>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600">
                  Where can I track a submitted grievance?
                  <ChevronDown className="h-4 w-4 shrink-0 text-rose-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pt-3 text-xs leading-relaxed text-slate-600">
                  Sign in and open My Grievances to see your case details and current status.
                </p>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600">
                  Can I edit or withdraw a grievance after submitting it?
                  <ChevronDown className="h-4 w-4 shrink-0 text-rose-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pt-3 text-xs leading-relaxed text-slate-600">
                  You can edit or withdraw your grievance while its status is Submitted and before an administrator begins reviewing it.
                </p>
              </details>
            </div>
          </section>

          <section id="contact" className="scroll-mt-24 py-16" data-scroll-reveal>
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Get In Touch
              </span>
              <h2 className="mb-3 text-2xl font-bold text-slate-900 sm:text-3xl">Contact Support &amp; Helpdesk</h2>
              <p className="text-xs text-slate-600 sm:text-sm">Have questions regarding system guidelines, ticket statuses, or general campus support? Send us a message directly.</p>
            </div>
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">
              <aside className="space-y-6 rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm">
                <h3 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">Office of Student Affairs (OSAS)</h3>
                <div className="flex items-start gap-3 text-xs">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                  <div><p className="font-semibold text-slate-800">Location</p><p className="text-slate-500">Normal Road, Baliwasan, Zamboanga City, 7000 Philippines</p></div>
                </div>
                <div className="flex items-start gap-3 text-xs">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                  <div><p className="font-semibold text-slate-800">Email Inquiries</p><p className="text-slate-500">osas@wmsu.edu.ph / campuscare@wmsu.edu.ph</p></div>
                </div>
                <div className="flex items-start gap-3 text-xs">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                  <div><p className="font-semibold text-slate-800">Hotline</p><p className="text-slate-500">(062) 991-1771 loc. 104</p></div>
                </div>
                <p className="rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-[11px] leading-relaxed text-rose-700">
                  <strong>Emergency Notice:</strong> For immediate personal safety or urgent crisis response, contact campus security or the nearest guidance center immediately.
                </p>
              </aside>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm lg:col-span-2">
                {contactStatus && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">{contactStatus}</p>}
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-slate-700">Your Name
                      <input name="name" type="text" required placeholder="Juan Dela Cruz" className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-normal focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20" />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">Email Address
                      <input name="email" type="email" required placeholder="student@wmsu.edu.ph" className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-normal focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20" />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700">Subject
                    <input name="subject" type="text" required placeholder="Inquiry regarding ticket tracking process" className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-normal focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">Message
                    <textarea name="message" rows={4} required placeholder="Write your message here..." className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-normal focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20" />
                  </label>
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:w-auto">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send Message
                  </button>
                </form>
              </div>
            </div>
          </section>
        </main>

        <footer className="mt-20 border-t border-slate-200/80 py-8 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-4">
          <p>Western Mindanao State University SCGTS — © {new Date().getFullYear()} CampusCare. All rights reserved.</p>
          <a href="#privacy" className="font-medium text-slate-600 hover:text-rose-600 transition-colors">
            Data Privacy (RA 10173)
          </a>
        </footer>
      </div>
    </div>
  );
}
