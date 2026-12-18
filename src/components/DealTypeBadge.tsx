'use client';

import React from 'react';
import { Car, DollarSign, Ear, Home } from 'lucide-react';
import type { DealTypeOption } from '@/lib/domain/types';

export const DEAL_TYPE_COLOR_CLASSES: Record<string, string> = {
  no_dinheiro: 'text-emerald-700',
  menor_valor: 'text-sky-700',
  maior_valor: 'text-purple-700',
  troca_na_orelha: 'text-amber-700',
  imovel_na_troca: 'text-rose-700',
};

export function DealTypeIcon({ type }: { type: DealTypeOption | string }) {
  switch (type) {
    case 'no_dinheiro':
      return (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-emerald-600" aria-hidden="true">
          <Car className="h-3.5 w-3.5" />
          <DollarSign className="h-3 w-3 -ml-0.5 stroke-[2.5]" />
        </span>
      );
    case 'menor_valor':
      return (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-sky-600" aria-hidden="true">
          <Car className="h-3.5 w-3.5" />
          <span className="text-[10px] font-black leading-none">&gt;</span>
          <Car className="h-2.5 w-2.5" />
        </span>
      );
    case 'maior_valor':
      return (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-purple-600" aria-hidden="true">
          <Car className="h-2.5 w-2.5" />
          <span className="text-[10px] font-black leading-none">&lt;</span>
          <Car className="h-3.5 w-3.5" />
        </span>
      );
    case 'troca_na_orelha':
      return (
        <span className="inline-flex shrink-0 items-center text-amber-600" aria-hidden="true">
          <Ear className="h-3.5 w-3.5" />
        </span>
      );
    case 'imovel_na_troca':
      return (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-rose-600" aria-hidden="true">
          <Car className="h-3.5 w-3.5" />
          <span className="text-[10px] font-black leading-none">&gt;</span>
          <Home className="h-3 w-3" />
        </span>
      );
    default:
      return (
        <span className="inline-flex shrink-0 items-center text-slate-500" aria-hidden="true">
          <Car className="h-3.5 w-3.5" />
        </span>
      );
  }
}
