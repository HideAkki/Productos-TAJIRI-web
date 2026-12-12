export default function Hero() {
  return (
    <>
      <section className="hero home-campaign" aria-labelledby="hero-title">
        <div className="campaign-main">
          <div className="campaign-copy">
            <div className="campaign-kicker"><span className="dot"/> HECHO DE LO NUESTRO <span className="kicker-line"/></div>
            <p className="campaign-index">PRODUCTOS TAJIRI® <span> / COLOMBIA</span></p>
            <h1 id="hero-title">Recrear la<br/>tradición<span className="hero-comma">,</span><br/><em>sin traicionarla.</em></h1>
            <p className="campaign-description">Café, cacao, lácteos y mucho más. Productos artesanales de autor, tradicionales e innovadores.</p>
            <div className="hero-actions"><a className="button primary campaign-cta" href="/productos">Explora nuestro universo <span aria-hidden="true">↗</span></a><a className="text-link" href="#historia">Nuestra esencia <span aria-hidden="true">↓</span></a></div>
            <div className="campaign-edition"><span>01 / 05</span><span>LA TRADICIÓN<br/>ESTÁ VIVA.</span></div>
          </div>
          <div className="campaign-art">
            <div className="art-grid" aria-hidden="true"/>
            <div className="art-disc" aria-hidden="true"/>

            <span className="art-spark" aria-hidden="true">✳</span>
            <img className="campaign-nala" src="/images/brand/nala.webp" srcSet="/images/responsive/16c0cf1c318ac5737e29-320.webp 320w, /images/responsive/85d6a48421f6d1f90a2b-480.webp 480w, /images/responsive/cdeac2d1083f1bd2a0be-800.webp 800w, /images/brand/nala.webp 1000w" sizes="(max-width: 650px) 90vw, (max-width: 1100px) 48vw, 690px" alt="Nala sostiene un envase de suero costeño Imara Asili y saluda: ¡A la orden!" width="1000" height="1000" fetchPriority="high"/>
            <span className="art-caption">NALA <span>·</span> DE NUESTRA CASA A LA TUYA.</span>
          </div>
        </div>
        <div className="campaign-bottom"><span>DESCUBRE TAJIRI</span><a href="#chakula" aria-label="Desplazarse a Chakula">SIGUE EXPLORANDO <span aria-hidden="true">↓</span></a><span>ARTESANÍA / INNOVACIÓN</span></div>
      </section>
      <div data-tj-consent-slot="" />
      <div className="campaign-marquee" aria-label="Café, cacao, lácteos, tradición e innovación"><div className="marquee-track" aria-hidden="true">{[0,1].map((n)=><div className="marquee-set" key={n}><span>CAFÉ</span><i>✳</i><span>CACAO</span><i>✳</i><span>LÁCTEOS</span><i>✳</i><span>TRADICIÓN</span><i>✳</i><span>INNOVACIÓN</span><i>✳</i></div>)}</div></div>
    </>
  );
}
