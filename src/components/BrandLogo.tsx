'use client';

import React, { useEffect, useState } from 'react';

interface BrandLogoProps {
  brand: string;
  size?: number;
  className?: string;
}

function normalizeBrandKey(brand: string): string {
  return brand
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BRAND_LOGO_FILES: Record<string, string> = {
  acura: 'Acura.png',
  agrale: 'Agrale.png',
  'alfa romeo': 'Alfa Romeo.png',
  'aston martin': 'ASTON MARTIN.png',
  audi: 'Audi.png',
  bmw: 'BMW.png',
  byd: 'BYD.png',
  cadillac: 'Cadillac.png',
  'caoa chery': 'Caoa Chery.png',
  chery: 'Caoa Chery.png',
  chana: 'CHANA.png',
  changan: 'CHANGAN.png',
  chrysler: 'Chrysler.png',
  citroen: 'Citroën.png',
  daewoo: 'Daewoo.png',
  daihatsu: 'Daihatsu.png',
  dodge: 'Dodge.png',
  ferrari: 'Ferrari.png',
  fiat: 'Fiat.png',
  ford: 'Ford.png',
  geely: 'GEELY.png',
  chevrolet: 'GM - Chevrolet.png',
  gm: 'GM - Chevrolet.png',
  'gm chevrolet': 'GM - Chevrolet.png',
  'great wall': 'GREAT WALL.png',
  gurgel: 'Gurgel.png',
  gwm: 'GWM.png',
  hafei: 'HAFEI.png',
  honda: 'Honda.png',
  hyundai: 'Hyundai.png',
  isuzu: 'Isuzu.png',
  jac: 'JAC.png',
  jaguar: 'Jaguar.png',
  jeep: 'Jeep.png',
  kia: 'Kia Motors.png',
  'kia motors': 'Kia Motors.png',
  lada: 'Lada.png',
  lamborghini: 'LAMBORGHINI.png',
  'land rover': 'Land Rover.png',
  lexus: 'Lexus.png',
  lifan: 'LIFAN.png',
  lobini: 'LOBINI.png',
  lotus: 'Lotus.png',
  mahindra: 'Mahindra.png',
  maserati: 'Maserati.png',
  mazda: 'Mazda.png',
  mclaren: 'Mclaren.png',
  'mercedes benz': 'Mercedes-Benz.png',
  mercedes: 'Mercedes-Benz.png',
  mercury: 'Mercury.png',
  mg: 'MG.png',
  mini: 'MINI.png',
  mitsubishi: 'Mitsubishi.png',
  nissan: 'Nissan.png',
  peugeot: 'Peugeot.png',
  plymouth: 'Plymouth.png',
  pontiac: 'Pontiac.png',
  porsche: 'Porsche.png',
  ram: 'RAM.png',
  renault: 'Renault.png',
  'rolls royce': 'Rolls-Royce.png',
  rover: 'Rover.png',
  saab: 'Saab.png',
  saturn: 'Saturn.png',
  seat: 'Seat.png',
  smart: 'smart.png',
  ssangyong: 'SSANGYONG.png',
  subaru: 'Subaru.png',
  suzuki: 'Suzuki.png',
  toyota: 'Toyota.png',
  troller: 'Troller.png',
  volvo: 'Volvo.png',
  volkswagen: 'VW - VolksWagen.png',
  vw: 'VW - VolksWagen.png',
  'vw volkswagen': 'VW - VolksWagen.png',
  // Marcas de Motos
  yamaha: 'Yamaha.png',
  kawasaki: 'Kawasaki.png',
  ducati: 'Ducati.png',
  'harley davidson': 'Harley-Davidson.png',
  triumph: 'Triumph.png',
  'royal enfield': 'Royal Enfield.png',
  ktm: 'KTM.png',
  bajaj: 'Bajaj.png',
  haojue: 'Haojue.png',
  shineray: 'Shineray.png',
  dafra: 'Dafra.png',
  avelloz: 'Avelloz.png',
  mottu: 'Mottu.png',
  zontes: 'Zontes.png',
  cfmoto: 'CFMoto.png',
  gasgas: 'GasGas.png',
  husqvarna: 'Husqvarna.png',
  'mv agusta': 'MV Agusta.png',
  aprilia: 'Aprilia.png',
  piaggio: 'Piaggio.png',
  indian: 'Indian.png',
  // Marcas de Caminhões
  scania: 'Scania.png',
  daf: 'DAF.png',
  man: 'MAN.png',
  shacman: 'Shacman.png',
  gmc: 'GMC.png',
  'effa jmc': 'EFFA-JMC.png',
  effa: 'EFFA-JMC.png',
};

export function resolveBrandLogoSrc(brand: string): string | null {
  const key = normalizeBrandKey(brand);
  if (!key) return null;

  const direct = BRAND_LOGO_FILES[key];
  if (direct) return encodeURI(`/logos/${direct}`);

  for (const [mapKey, file] of Object.entries(BRAND_LOGO_FILES)) {
    if (mapKey.length >= 3 && (key.includes(mapKey) || mapKey.includes(key))) {
      return encodeURI(`/logos/${file}`);
    }
  }

  return null;
}

/**
 * Renderiza o emblema/logo oficial da marca automotiva a partir de /public/logos.
 */
export function BrandLogo({ brand, size = 30, className = '' }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);
  const logoSrc = resolveBrandLogoSrc(brand);

  useEffect(() => {
    setImgError(false);
  }, [logoSrc]);

  if (logoSrc && !imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        title={brand}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-0.5 shadow-2xs ${className}`}
      >
        <img
          key={logoSrc}
          src={logoSrc}
          alt={brand}
          onError={() => setImgError(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  const initials = brand.trim().slice(0, 2).toUpperCase();
  return (
    <div
      style={{ width: size, height: size }}
      title={brand}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-slate-200 bg-uva-700 text-[10px] font-bold text-white ${className}`}
    >
      {initials}
    </div>
  );
}
