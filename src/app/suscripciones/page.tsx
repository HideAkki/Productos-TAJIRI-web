import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PackageCollection } from "@/components/store/Collection";
import { subscriptionIdentity, subscriptionDescriptor, subscriptionTagline } from "@/lib/store/identity";
export default function StoreHome() {
  return (
    <>
      <section className="store-hero">
        <div className="hero-type">
          <h1>{subscriptionIdentity}</h1>
          <p className="club-descriptor">{subscriptionDescriptor}</p>
          <p className="club-tagline"><em>{subscriptionTagline}</em></p>
          <p className="club-delivery">
            Elige un paquete o arma el tuyo con entregas semanales, quincenales o mensuales.
          </p>
          <div>
            <Link
              className="store-primary-button"
              href="/suscripciones/paquetes"
            >
              Explorar paquetes <ArrowRight size={17} />
            </Link>
            <Link
              className="store-text-link"
              href="/suscripciones/paquetes/crear"
            >
              Crear mi paquete
            </Link>
          </div>
        </div>
        <div className="hero-still">
          <Image
            src="/campanas/chakula-cafe/assets/taza-cotidiana.webp"
            alt="Chakula Premium Café junto a una taza preparada"
            fill
            sizes="(max-width:650px) 100vw, 50vw"
            preload
          />
        </div>
      </section>
      <PackageCollection home />
    </>
  );
}
