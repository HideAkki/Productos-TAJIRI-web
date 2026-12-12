export default function Story() {
  return (
    <>
      <section className="story" id="historia" aria-labelledby="story-title"><div className="story-image"><img src="/images/home/desayuno.webp" srcSet="/images/responsive/f87a9aba10c569b5b801-320.webp 320w, /images/responsive/06218bee1d397681ff8a-480.webp 480w, /images/responsive/ce5e163d0dee4206976a-640.webp 640w, /images/home/desayuno.webp 800w" sizes="(max-width: 650px) 100vw, 60vw" alt="Sugerencia ilustrativa de consumo de yogurt griego con frutas y granola" width="800" height="1000" loading="lazy" decoding="async"/><span>IMAGEN ILUSTRATIVA / SUGERENCIA DE CONSUMO</span></div><div className="story-copy"><p className="eyebrow"><span className="dot"></span> 04 / NUESTRA ESENCIA</p><h2 id="story-title">Lo nuestro.<br/><em>De otra manera.</em></h2><p>La tradición no tiene que quedarse quieta. En PRODUCTOS TAJIRI® buscamos nuevas formas de disfrutar los sabores que nos identifican, con respeto por su origen.</p><div className="story-detail"><span>✳</span><div><h3>La leche de búfala sigue siendo parte de nuestra esencia.</h3><p>Una base importante de nuestra línea de lácteos artesanales y una parte de un portafolio que sigue creciendo.</p></div></div><a className="button light-button" href="/nuestra-historia">Conocer nuestra historia ↗</a></div></section>
      <section className="innovation section" id="innovacion" aria-labelledby="innovation-title">
        <div className="innovation-intro"><p className="eyebrow"><span className="dot"></span> 05 / SIEMPRE CREANDO</p><h2 id="innovation-title">La tradición<br/><em>también evoluciona.</em></h2><p>Exploramos nuevas maneras de llevar lo artesanal a la vida cotidiana. Conoce nuestras líneas y las historias detrás de cada desarrollo.</p></div>
        <div className="innovation-editorial">
          <a className="innovation-leactiva" href="/campanas/leactiva/index.html" aria-label="Descubre LEACTIVA"><img src="/campanas/leactiva/assets/linea.webp" srcSet="/images/responsive/35f7e53536e75a7267b0-320.webp 320w, /images/responsive/095e5df06a23fb144b6f-480.webp 480w, /images/responsive/3a53327396473c5a38ac-800.webp 800w, /campanas/leactiva/assets/linea.webp 1120w" sizes="(max-width: 650px) 100vw, 60vw" alt="Cuatro botellas de la colección LEACTIVA" width="1120" height="1400" loading="lazy" decoding="async"/><span className="innovation-kicker">01 / DESCUBRE LA COLECCIÓN</span><div className="innovation-caption"><div><h3>LEACTIVA</h3><p>Bebida botánica artesanal · 4 sabores</p></div><span className="innovation-arrow" aria-hidden="true">↗</span></div></a>
          <ul className="innovation-upcoming">
            {["TURARI", "Nala Peinate"].map((name) => (
              <li className="innovation-next" key={name}>
                <b>{name}</b>
                <span>En desarrollo</span>
              </li>
            ))}
          </ul>
          <a className="text-link" href="#contacto">Conoce nuestras novedades ↗</a>
        </div>
      </section>
    </>
  );
}
