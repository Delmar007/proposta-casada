'use client';

import React from 'react';

interface SubcategoryIllustrationProps {
  category: string;
  subcategory: string;
  className?: string;
}

function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Desenhos vetoriais limpos de perfil para os cards visuais de subcategorias
 * (estilo showroom moderno, inspirados nos ícones de carroceria).
 */
export function SubcategoryIllustration({
  category,
  subcategory,
  className = 'h-9 w-16',
}: SubcategoryIllustrationProps) {
  const cat = norm(category);
  const sub = norm(subcategory);

  // ==================== CARROS ====================
  if (cat.includes('carro')) {
    // SUV / Jipe
    if (sub.includes('suv') || sub.includes('jipe')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="31" ry="2.5" fill="#e2e8f0" />
          <path
            d="M11 27V19L16 12H46L56 18H67C69.5 18 71 19.8 71 22V27H11Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M18 14H32V19H15L18 14Z" fill="#334155" />
          <path d="M35 14H45L52 19H35V14Z" fill="#334155" />
          <circle cx="22" cy="28" r="5.5" fill="#1e293b" />
          <circle cx="22" cy="28" r="2.5" fill="#cbd5e1" />
          <circle cx="58" cy="28" r="5.5" fill="#1e293b" />
          <circle cx="58" cy="28" r="2.5" fill="#cbd5e1" />
        </svg>
      );
    }

    // Picape / Camionete
    if (sub.includes('picape') || sub.includes('camionete')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="32" ry="2.5" fill="#e2e8f0" />
          <path
            d="M9 27V20H32V12H48L57 19H69C70.5 19 71.5 20.5 71.5 22V27H9Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M35 14H46.5L53 19H35V14Z" fill="#334155" />
          <circle cx="21" cy="28" r="5.5" fill="#1e293b" />
          <circle cx="21" cy="28" r="2.5" fill="#cbd5e1" />
          <circle cx="59" cy="28" r="5.5" fill="#1e293b" />
          <circle cx="59" cy="28" r="2.5" fill="#cbd5e1" />
        </svg>
      );
    }

    // Hatch
    if (sub.includes('hatch')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="28" ry="2.5" fill="#e2e8f0" />
          <path
            d="M15 27V20L21 13H45L56 19H65C67 19 68 20.5 68 22.5V27H15Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M23 15H34V19.5H19L23 15Z" fill="#334155" />
          <path d="M36.5 15H44L52 19.5H36.5V15Z" fill="#334155" />
          <circle cx="24" cy="28" r="5" fill="#1e293b" />
          <circle cx="24" cy="28" r="2.2" fill="#cbd5e1" />
          <circle cx="56" cy="28" r="5" fill="#1e293b" />
          <circle cx="56" cy="28" r="2.2" fill="#cbd5e1" />
        </svg>
      );
    }

    // Cupê / Esportivo / Conversível
    if (sub.includes('cupe') || sub.includes('esportivo') || sub.includes('conversivel')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="31" ry="2.5" fill="#e2e8f0" />
          <path
            d="M10 27V22L22 19L32 14H48L58 19.5H69C70.5 19.5 71.5 21 71.5 23V27H10Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {!sub.includes('conversivel') && (
            <path d="M32 15.5H46.5L54 19.5H27L32 15.5Z" fill="#334155" />
          )}
          <circle cx="23" cy="28" r="5" fill="#1e293b" />
          <circle cx="23" cy="28" r="2.3" fill="#cbd5e1" />
          <circle cx="58" cy="28" r="5" fill="#1e293b" />
          <circle cx="58" cy="28" r="2.3" fill="#cbd5e1" />
        </svg>
      );
    }

    // Minivan / Perua
    if (sub.includes('minivan') || sub.includes('perua')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="31" ry="2.5" fill="#e2e8f0" />
          <path
            d="M11 27V18L15 12H50L61 18.5H68C69.5 18.5 70.5 20 70.5 22V27H11Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M16.5 14H31V19H14.5L16.5 14Z" fill="#334155" />
          <path d="M33.5 14H48.5L56.5 19H33.5V14Z" fill="#334155" />
          <circle cx="22" cy="28" r="5" fill="#1e293b" />
          <circle cx="22" cy="28" r="2.2" fill="#cbd5e1" />
          <circle cx="58" cy="28" r="5" fill="#1e293b" />
          <circle cx="58" cy="28" r="2.2" fill="#cbd5e1" />
        </svg>
      );
    }

    // Elétrico / Híbrido (Sedã com raio verde)
    if (sub.includes('eletrico') || sub.includes('hibrido')) {
      return (
        <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="40" cy="34" rx="31" ry="2.5" fill="#e2e8f0" />
          <path
            d="M10 27V21.5L18 19L27 13H48L58 19H69C70.5 19 71.5 20.5 71.5 22.5V27H10Z"
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M28 15H46.5L54 19H23L28 15Z" fill="#334155" />
          <path d="M41 8L37 14H40.5L39 18L44 12H40.5L41 8Z" fill="#10b981" />
          <circle cx="23" cy="28" r="5" fill="#1e293b" />
          <circle cx="23" cy="28" r="2.2" fill="#cbd5e1" />
          <circle cx="58" cy="28" r="5" fill="#1e293b" />
          <circle cx="58" cy="28" r="2.2" fill="#cbd5e1" />
        </svg>
      );
    }

    // Sedã (padrão Carros)
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="31" ry="2.5" fill="#e2e8f0" />
        <path
          d="M10 27V21.5L18 19L27 13H48L58 19H69C70.5 19 71.5 20.5 71.5 22.5V27H10Z"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M28 15H37.5V19H23L28 15Z" fill="#334155" />
        <path d="M40 15H46.5L54 19H40V15Z" fill="#334155" />
        <circle cx="23" cy="28" r="5" fill="#1e293b" />
        <circle cx="23" cy="28" r="2.2" fill="#cbd5e1" />
        <circle cx="58" cy="28" r="5" fill="#1e293b" />
        <circle cx="58" cy="28" r="2.2" fill="#cbd5e1" />
      </svg>
    );
  }

  // ==================== MOTOS ====================
  if (cat.includes('moto')) {
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="26" ry="2.2" fill="#e2e8f0" />
        <circle cx="22" cy="27" r="6.5" stroke="#1e293b" strokeWidth="2.4" fill="#f8fafc" />
        <circle cx="22" cy="27" r="2" fill="#64748b" />
        <circle cx="58" cy="27" r="6.5" stroke="#1e293b" strokeWidth="2.4" fill="#f8fafc" />
        <circle cx="58" cy="27" r="2" fill="#64748b" />
        <path
          d="M22 27L32 19H45L53 14L58 27M32 19L28 15H36M45 19L42 26H31"
          stroke="#1e293b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M36 16H47L51 19H35L36 16Z" fill="#5e17eb" />
      </svg>
    );
  }

  // ==================== CAMINHÕES ====================
  if (cat.includes('caminh')) {
    const isCavalo = sub.includes('cavalo');
    const isBau = sub.includes('bau') || sub.includes('refrigerado');
    const isCacamba = sub.includes('cacamba');
    const isTruckOrTracado =
      sub.includes('truck') || sub.includes('tracado') || sub.includes('bitruck');

    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="33" ry="2.5" fill="#e2e8f0" />
        {!isCavalo && (
          <path
            d={
              isCacamba
                ? 'M9 26V13H45L42 26H9Z'
                : isBau
                  ? 'M9 26V9H46V26H9Z'
                  : 'M9 26V17H46V26H9Z'
            }
            fill="#f8fafc"
            stroke="#1e293b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}
        {/* Cabine */}
        <path
          d="M48 26V12H61L68 18.5V26H48Z"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M51 14H59.5L64.5 18.5H51V14Z" fill="#334155" />
        {/* Chassis para cavalo */}
        {isCavalo && <rect x="14" y="22" width="34" height="4" rx="1" fill="#334155" />}
        {/* Rodas */}
        <circle cx="20" cy="28" r="4.5" fill="#1e293b" />
        <circle cx="20" cy="28" r="1.8" fill="#cbd5e1" />
        {isTruckOrTracado && (
          <>
            <circle cx="31" cy="28" r="4.5" fill="#1e293b" />
            <circle cx="31" cy="28" r="1.8" fill="#cbd5e1" />
          </>
        )}
        <circle cx="59" cy="28" r="4.5" fill="#1e293b" />
        <circle cx="59" cy="28" r="1.8" fill="#cbd5e1" />
      </svg>
    );
  }

  // ==================== ÔNIBUS / VANS ====================
  if (cat.includes('onibus') || cat.includes('van')) {
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="32" ry="2.5" fill="#e2e8f0" />
        <path
          d="M10 27V12C10 10.5 11.2 9.5 13 9.5H62L69 16V27H10Z"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <rect x="14" y="13" width="11" height="6" rx="1" fill="#334155" />
        <rect x="28" y="13" width="11" height="6" rx="1" fill="#334155" />
        <rect x="42" y="13" width="11" height="6" rx="1" fill="#334155" />
        <path d="M56 13H61L66 19H56V13Z" fill="#334155" />
        <circle cx="22" cy="28" r="4.8" fill="#1e293b" />
        <circle cx="22" cy="28" r="2" fill="#cbd5e1" />
        <circle cx="58" cy="28" r="4.8" fill="#1e293b" />
        <circle cx="58" cy="28" r="2" fill="#cbd5e1" />
      </svg>
    );
  }

  // ==================== TRICICLOS / QUADRICICLOS / UTVs ====================
  if (cat.includes('triciclo') || cat.includes('quadriciclo') || cat.includes('utv')) {
    if (sub.includes('utv')) {
      return (
        <img
          src="/icons/utv.png"
          alt="UTV"
          className={`${className} object-contain mix-blend-multiply`}
        />
      );
    }
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="26" ry="2.2" fill="#e2e8f0" />
        <path
          d="M18 25L25 16H46L56 13L62 25H18Z"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="27" r="5.5" fill="#1e293b" />
        <circle cx="23" cy="27" r="2.2" fill="#cbd5e1" />
        <circle cx="57" cy="27" r="5.5" fill="#1e293b" />
        <circle cx="57" cy="27" r="2.2" fill="#cbd5e1" />
      </svg>
    );
  }

  // ==================== NÁUTICA ====================
  if (cat.includes('nautica')) {
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <path d="M12 22H68L61 30H18L12 22Z" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M26 22L34 14H50L56 22H26Z" fill="#334155" />
        <path d="M10 33C16 31 22 35 28 33C34 31 40 35 46 33C52 31 58 35 64 33C67 32 70 33 72 33" stroke="#0ea5e9" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // ==================== TRATORES / REBOCÁVEIS ====================
  if (cat.includes('trator') || cat.includes('reboc')) {
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="28" ry="2.3" fill="#e2e8f0" />
        <path
          d="M18 25V11H38V17H60V25H18Z"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <rect x="22" y="13" width="12" height="7" rx="1" fill="#334155" />
        <circle cx="26" cy="26" r="7" fill="#1e293b" />
        <circle cx="26" cy="26" r="3" fill="#cbd5e1" />
        <circle cx="56" cy="28" r="4.5" fill="#1e293b" />
        <circle cx="56" cy="28" r="1.8" fill="#cbd5e1" />
      </svg>
    );
  }

  // ==================== IMÓVEIS (Residências / Comerciais / Rurais) ====================
  if (cat.includes('comerc') || sub.includes('apartamento') || sub.includes('predio') || sub.includes('sala')) {
    return (
      <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
        <ellipse cx="40" cy="34" rx="26" ry="2.2" fill="#e2e8f0" />
        <rect x="24" y="8" width="32" height="24" rx="2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.7" />
        <rect x="29" y="12" width="5" height="4" fill="#334155" />
        <rect x="37.5" y="12" width="5" height="4" fill="#334155" />
        <rect x="46" y="12" width="5" height="4" fill="#334155" />
        <rect x="29" y="19" width="5" height="4" fill="#334155" />
        <rect x="37.5" y="19" width="5" height="4" fill="#334155" />
        <rect x="46" y="19" width="5" height="4" fill="#334155" />
        <rect x="36" y="26" width="8" height="6" fill="#5e17eb" />
      </svg>
    );
  }

  // Casa / Fazenda / Sítio / Terreno
  return (
    <svg viewBox="0 0 80 40" className={className} fill="none" aria-hidden="true">
      <ellipse cx="40" cy="34" rx="27" ry="2.2" fill="#e2e8f0" />
      <path d="M18 20L40 8L62 20" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 18V32H57V18" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.7" strokeLinejoin="round" />
      <rect x="36" y="23" width="8" height="9" fill="#5e17eb" />
      <rect x="27" y="21" width="6" height="5" fill="#334155" />
      <rect x="47" y="21" width="6" height="5" fill="#334155" />
    </svg>
  );
}
