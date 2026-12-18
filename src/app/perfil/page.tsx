'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  FileText,
  LogOut,
  RefreshCw,
  Save,
  ScanFace,
  ShieldCheck,
  Upload,
  User,
  AlertTriangle,
} from 'lucide-react';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { AuthGate } from '@/components/AuthGate';
import {
  BRAZIL_STATES,
  CAMPO_GRANDE_NEIGHBORHOODS,
  UNLOCKED_PROFILE_CITIES_BY_UF,
  UNLOCKED_PROFILE_UFS,
  getCitiesByUF,
} from '@/lib/geo/brazil-locations';
import {
  compareSelfieWithCnhImage,
  FaceComparisonResult,
  processCnhDigitalPdf,
} from '@/lib/kyc/face-verification';

function formatWhatsapp(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export default function PerfilPage() {
  const router = useRouter();
  const { userId, currentUser, userEmail, isAuthenticated, logout } = useActiveUser();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  // Etapa 2: WhatsApp (com confirmação por código) + Endereço
  const [whatsapp, setWhatsapp] = useState('');
  const [whatsappVerified, setWhatsappVerified] = useState(false);
  const [sentCode, setSentCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState('');
  const [savingStage2, setSavingStage2] = useState(false);
  const [stage2Error, setStage2Error] = useState('');
  const [showStage2ReadyModal, setShowStage2ReadyModal] = useState(false);

  // Endereço do usuário (ViaCEP ou manual; MS e Campo Grande travados inicialmente)
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [streetNumber, setStreetNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [addressUf, setAddressUf] = useState('MS');
  const [addressCity, setAddressCity] = useState('Campo Grande');
  const [loadingCep, setLoadingCep] = useState(false);
  const [cepFeedback, setCepFeedback] = useState('');

  // Etapa 3: Dados extraídos da CNH Digital + Placa/RENAVAM
  const [cpf, setCpf] = useState('');
  const [rg, setRg] = useState('');
  const [localCityUf, setLocalCityUf] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [cnhFileName, setCnhFileName] = useState('');
  const [cnhImageDataUrl, setCnhImageDataUrl] = useState('');
  const [parsingPdf, setParsingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [renavam, setRenavam] = useState('');
  const [platePhotoDataUrl, setPlatePhotoDataUrl] = useState('');

  // Reconhecimento facial com armação oval
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [selfieDataUrl, setSelfieDataUrl] = useState('');
  const [comparingFaces, setComparingFaces] = useState(false);
  const [faceResult, setFaceResult] = useState<FaceComparisonResult | null>(null);

  // Salvamento no banco de dados
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const platePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Pré-preenche nome e e-mail do usuário logado e carrega perfil salvo do banco
  useEffect(() => {
    if (!isAuthenticated) return;
    setFullName((prev) => prev || currentUser.label);
    setEmail((prev) => prev || userEmail);

    fetch(`/api/profile?userId=${encodeURIComponent(userId)}`, {
      headers: { 'x-user-id': userId },
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => {
        const p = d?.profile;
        if (!p) return;
        if (p.fullName) setFullName(p.fullName);
        if (p.email) setEmail(p.email);
        if (p.whatsapp) setWhatsapp(p.whatsapp);
        if (p.whatsappVerified) setWhatsappVerified(true);
        if (p.cep) setCep(p.cep);
        if (p.street) setStreet(p.street);
        if (p.streetNumber) setStreetNumber(p.streetNumber);
        if (p.neighborhood) setNeighborhood(p.neighborhood);
        if (p.state && UNLOCKED_PROFILE_UFS.includes(p.state)) setAddressUf(p.state);
        if (
          p.city &&
          (UNLOCKED_PROFILE_CITIES_BY_UF[p.state || 'MS'] ?? []).includes(p.city)
        ) {
          setAddressCity(p.city);
        }
        if (p.cpf) setCpf(p.cpf);
        if (p.rg) setRg(p.rg);
        if (p.cnhNumber) setLocalCityUf(p.cnhNumber);
        if (p.birthDate) setBirthDate(p.birthDate);
        if (p.cnhFileName) setCnhFileName(p.cnhFileName);
        if (p.cnhImageDataUrl) setCnhImageDataUrl(p.cnhImageDataUrl);
        if (p.plateNumber) setPlateNumber(p.plateNumber);
        if (p.renavam) setRenavam(p.renavam);
        if (p.platePhotoDataUrl) setPlatePhotoDataUrl(p.platePhotoDataUrl);
        if (p.selfieImageDataUrl) setSelfieDataUrl(p.selfieImageDataUrl);
        if (p.faceVerified) {
          setFaceResult({
            matched: true,
            similarityPercent: p.faceMatchScore ?? 85,
            distance: 0.35,
            message: `Identidade facial verificada (${p.faceMatchScore ?? 85}% de compatibilidade com a CNH).`,
          });
        }
        const hasWhatsapp =
          typeof p.whatsapp === 'string' && p.whatsapp.replace(/\D/g, '').length >= 10;
        const hasAddress = Boolean(p.street && p.streetNumber && p.neighborhood);
        if (hasWhatsapp && p.whatsappVerified && hasAddress) {
          window.localStorage.setItem('mp_stage2_completed', 'true');
        }
        if (hasWhatsapp && p.faceVerified) {
          window.localStorage.setItem('mp_profile_completed', 'true');
          window.localStorage.setItem('mp_stage2_completed', 'true');
          window.dispatchEvent(new Event('mp-profile-updated'));
        }
      })
      .catch(() => {});
  }, [isAuthenticated, userId, currentUser.label, userEmail]);

  const handleCepChange = async (raw: string) => {
    const formatted = formatCep(raw);
    setCep(formatted);
    setCepFeedback('');
    const digits = formatted.replace(/\D/g, '');
    if (digits.length !== 8) return;

    setLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (data?.erro) {
        setCepFeedback('CEP não encontrado. Preencha Rua, Nº e Bairro manualmente.');
        return;
      }
      if (data.logradouro) setStreet(String(data.logradouro));
      if (data.bairro) setNeighborhood(String(data.bairro));
      if (data.uf && UNLOCKED_PROFILE_UFS.includes(data.uf)) {
        setAddressUf(data.uf);
      }
      if (
        data.localidade &&
        (UNLOCKED_PROFILE_CITIES_BY_UF[data.uf || 'MS'] ?? []).includes(data.localidade)
      ) {
        setAddressCity(data.localidade);
      } else if (data.localidade && data.localidade !== 'Campo Grande') {
        setCepFeedback('Atendimento inicial exclusivo para Campo Grande - MS.');
      }
    } catch {
      setCepFeedback('Não foi possível consultar o CEP agora. Você pode preencher manualmente.');
    } finally {
      setLoadingCep(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleImportCnhPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfFeedback('Selecione um arquivo PDF válido exportado pela CNH Digital.');
      return;
    }
    setParsingPdf(true);
    setPdfFeedback('Lendo PDF da CNH Digital e extraindo documentos...');
    setFaceResult(null);
    try {
      const { imageDataUrl, extracted } = await processCnhDigitalPdf(file, (statusMsg) => {
        setPdfFeedback(statusMsg);
      });
      setCnhFileName(file.name);
      setCnhImageDataUrl(imageDataUrl);
      window.sessionStorage.setItem('mp_cnh_imported', 'true');
      window.dispatchEvent(new Event('mp-profile-updated'));
      if (extracted.cpf) setCpf(extracted.cpf);
      if (extracted.rg) setRg(extracted.rg);
      if (extracted.local) setLocalCityUf(extracted.local);
      if (extracted.birthDate) setBirthDate(extracted.birthDate);
      if (extracted.fullName && (!fullName || fullName === currentUser.label)) {
        setFullName(extracted.fullName);
      }

      const foundCount = [extracted.cpf, extracted.rg, extracted.local, extracted.birthDate].filter(
        Boolean
      ).length;
      setPdfFeedback(
        foundCount > 0
          ? `PDF importado com sucesso! ${foundCount} documento(s) reconhecido(s) automaticamente.`
          : 'PDF importado! Confira ou complete os dados da CNH abaixo.'
      );
    } catch (err) {
      setPdfFeedback(
        err instanceof Error ? err.message : 'Não foi possível ler o PDF da CNH Digital.'
      );
    } finally {
      setParsingPdf(false);
      e.target.value = '';
    }
  };

  const handleStartCamera = async () => {
    setCameraError('');
    setSelfieDataUrl('');
    setFaceResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Não foi possível acessar a câmera. Permita o uso da câmera no navegador e tente novamente.'
      );
    }
  };

  const handleCaptureAndCompare = async () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Espelha horizontalmente para corresponder à visualização frontal
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const captured = canvas.toDataURL('image/jpeg', 0.9);
    setSelfieDataUrl(captured);
    stopCamera();

    if (!cnhImageDataUrl) {
      setFaceResult({
        matched: false,
        similarityPercent: 0,
        distance: 1,
        message: 'Importe primeiro o PDF da CNH Digital para realizar o reconhecimento facial.',
      });
      return;
    }

    setComparingFaces(true);
    try {
      const result = await compareSelfieWithCnhImage(captured, cnhImageDataUrl);
      setFaceResult(result);
      if (result.matched) {
        window.sessionStorage.setItem('mp_face_validated', 'true');
        window.dispatchEvent(new Event('mp-profile-updated'));
      }
    } catch {
      setFaceResult({
        matched: false,
        similarityPercent: 0,
        distance: 1,
        message:
          'O motor de reconhecimento facial ainda estava inicializando. Clique em "Reavaliar comparação facial" ou fotografe novamente.',
      });
    } finally {
      setComparingFaces(false);
    }
  };

  const handleSendWhatsappCode = async () => {
    const digits = whatsapp.replace(/\D/g, '');
    if (digits.length < 10) {
      setCodeFeedback('Informe um número de WhatsApp válido com DDD antes de enviar o código.');
      return;
    }
    setCodeFeedback('Enviando código para o seu WhatsApp...');
    try {
      const res = await fetch('/api/whatsapp-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ userId, whatsapp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSentCode('');
        setWhatsappVerified(false);
        setCodeFeedback(
          data.error ?? 'Não foi possível enviar o código diretamente para o seu WhatsApp.'
        );
        return;
      }
      setSentCode('sent');
      setCodeInput('');
      setWhatsappVerified(false);
      setCodeFeedback(
        'Código de 6 dígitos enviado para o seu WhatsApp! Abra seu WhatsApp e digite o código recebido abaixo.'
      );
    } catch {
      setCodeFeedback('Erro de conexão ao tentar enviar código pelo WhatsApp.');
    }
  };

  const handleVerifyWhatsappCode = async () => {
    if (!sentCode) {
      setCodeFeedback('Clique em "Enviar código" primeiro.');
      return;
    }
    if (codeInput.trim().length !== 6) {
      setCodeFeedback('Digite os 6 dígitos recebidos no seu WhatsApp.');
      return;
    }
    try {
      const res = await fetch('/api/whatsapp-otp', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          userId,
          whatsapp,
          code: codeInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        setCodeFeedback(data.error ?? 'Código incorreto. Verifique os 6 dígitos no seu WhatsApp.');
        return;
      }
      setWhatsappVerified(true);
      setCodeFeedback('Celular / WhatsApp confirmado com sucesso!');
    } catch {
      setCodeFeedback('Erro de conexão ao confirmar o código.');
    }
  };

  const handleSaveStage2 = async () => {
    setStage2Error('');
    const digits = whatsapp.replace(/\D/g, '');
    if (digits.length < 10 || !whatsappVerified) {
      setStage2Error('Confirme seu número de celular (WhatsApp) pelo código de 6 dígitos primeiro.');
      return;
    }
    if (!street.trim() || !streetNumber.trim() || !neighborhood.trim()) {
      setStage2Error('Preencha Rua, Nº e Bairro (ou consulte pelo CEP) para concluir a Etapa 2.');
      return;
    }
    setSavingStage2(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          userId,
          fullName,
          email,
          whatsapp,
          whatsappVerified: true,
          cep,
          street,
          streetNumber,
          neighborhood,
          state: addressUf,
          city: addressCity,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStage2Error(json.error ?? 'Erro ao salvar Etapa 2.');
      } else {
        window.localStorage.setItem('mp_stage2_completed', 'true');
        window.dispatchEvent(new Event('mp-profile-updated'));
        setShowStage2ReadyModal(true);
      }
    } catch {
      setStage2Error('Erro de conexão ao salvar WhatsApp e Endereço.');
    } finally {
      setSavingStage2(false);
    }
  };

  const handlePlatePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPlatePhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneDigits = whatsapp.replace(/\D/g, '');
    if (phoneDigits.length < 10 || !whatsappVerified) {
      setSaveError('Confirme seu número de WhatsApp por código na Etapa 2 antes de salvar.');
      return;
    }
    if (!street.trim() || !streetNumber.trim() || !neighborhood.trim()) {
      setSaveError('Preencha o endereço completo (Rua, Nº e Bairro) na Etapa 2.');
      return;
    }
    const faceApproved = Boolean(faceResult?.matched && (faceResult.similarityPercent ?? 0) >= 50);
    if (!faceApproved) {
      setSaveError(
        'Reconhecimento facial obrigatório com mínimo de 50% de compatibilidade. Tire a foto novamente; abaixo de 50% o cadastro não é aceito.'
      );
      return;
    }
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          userId,
          fullName,
          email,
          whatsapp,
          whatsappVerified: true,
          cep,
          street,
          streetNumber,
          neighborhood,
          state: addressUf,
          city: addressCity,
          cpf,
          rg,
          cnhNumber: localCityUf,
          birthDate,
          cnhFileName,
          cnhImageDataUrl,
          plateNumber: plateNumber.trim().toUpperCase(),
          renavam: renavam.replace(/\D/g, ''),
          platePhotoDataUrl,
          selfieImageDataUrl: selfieDataUrl,
          faceVerified: Boolean(faceResult?.matched),
          faceMatchScore: faceResult?.similarityPercent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json.error ?? 'Erro ao salvar perfil.');
      } else {
        window.localStorage.setItem('mp_stage2_completed', 'true');
        window.localStorage.setItem('mp_profile_completed', 'true');
        window.sessionStorage.setItem('mp_just_approved', 'true');
        window.dispatchEvent(new Event('mp-profile-updated'));
        setSaveMessage(
          'Cadastro completo (Etapas 1, 2 e 3) arquivado com sucesso no banco de dados!'
        );
        router.push('/');
      }
    } catch {
      setSaveError('Erro de conexão ao salvar o perfil.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <AuthGate
        title="Faça login para acessar seu Perfil"
        description="Entre com Google ou Facebook para completar seu cadastro, importar sua CNH Digital e realizar o reconhecimento facial."
      >
        <></>
      </AuthGate>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1024px] space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-logo-purple text-white">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                Cadastro do Perfil & Verificação de Identidade
              </h1>
            </div>
          </div>

          {faceResult?.matched && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-logo-green px-3 py-1 text-xs font-extrabold text-logo-purple-950">
              <ShieldCheck className="h-4 w-4" />
              Identidade Verificada ({faceResult.similarityPercent}%)
            </span>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
          {/* 1. Cadastro Bronze (Etapa 1: apenas Nome e E-mail — permite entrar e navegar) */}
          <section className="space-y-4 rounded-2xl border-2 border-amber-700/35 bg-amber-100/65 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-900 sm:text-[15px]">
                1- Bronze
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Navegação liberada
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                  Nome completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 sm:text-[15px]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                  E-mail
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-900 sm:text-[15px]"
                />
              </div>
            </div>
          </section>

          {/* 2. Cadastro Prata — WhatsApp e Endereço (Etapa 2: confirmação por código + CEP/Endereço — libera envio de propostas) */}
          <section
            id="etapa-2"
            className="space-y-4 rounded-2xl border-2 border-slate-400/70 bg-slate-200/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 sm:text-[15px]">
                2- Prata
              </h2>
              {whatsappVerified && street.trim() && streetNumber.trim() && neighborhood.trim() ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Cadastro Prata ativo (apto a fazer propostas)
                </span>
              ) : (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  Preencher para fazer proposta
                </span>
              )}
            </div>

            {/* WhatsApp + Confirmação por código */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-bold text-slate-800">
                  WhatsApp (com DDD)
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => {
                    setWhatsapp(formatWhatsapp(e.target.value));
                    setWhatsappVerified(false);
                  }}
                  placeholder="(67) 99999-0000"
                  className="w-full rounded-lg border border-logo-green/70 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={handleSendWhatsappCode}
                  className="w-full rounded-lg bg-logo-purple px-3 py-2.5 text-xs font-extrabold uppercase text-white transition hover:bg-logo-purple-light"
                >
                  {sentCode ? 'Reenviar código' : 'Enviar código'}
                </button>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-bold text-slate-800">
                  Código de 6 dígitos
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  disabled={whatsappVerified}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-center text-sm font-extrabold tracking-widest text-slate-900 focus:border-logo-purple focus:outline-none disabled:bg-emerald-50 disabled:text-emerald-800"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleVerifyWhatsappCode}
                  disabled={whatsappVerified}
                  className={`w-full rounded-lg px-3 py-2.5 text-xs font-extrabold uppercase transition ${
                    whatsappVerified
                      ? 'bg-emerald-600 text-white'
                      : 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                  }`}
                >
                  {whatsappVerified ? 'Confirmado ✓' : 'Confirmar'}
                </button>
              </div>
            </div>

            {codeFeedback && (
              <p
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  whatsappVerified
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-white text-logo-purple'
                }`}
              >
                {codeFeedback}
              </p>
            )}

            {/* Endereço em uma única linha: CEP, Rua, Nº, Bairro, UF, Cidade */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-12">
                <div className="col-span-1 md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    CEP {loadingCep ? '(buscando...)' : '(opcional)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    placeholder="79000-000"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
                  />
                </div>

                <div className="col-span-2 md:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">Rua</label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Nome da rua"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-logo-purple focus:outline-none"
                  />
                </div>

                <div className="col-span-1 md:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">Nº</label>
                  <input
                    type="text"
                    value={streetNumber}
                    onChange={(e) => setStreetNumber(e.target.value)}
                    placeholder="Nº"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-900 focus:border-logo-purple focus:outline-none"
                  />
                </div>

                <div className="col-span-2 md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">Bairro</label>
                  <select
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
                  >
                    <option value="">Selecione o bairro</option>
                    {neighborhood && !CAMPO_GRANDE_NEIGHBORHOODS.includes(neighborhood) && (
                      <option value={neighborhood}>{neighborhood}</option>
                    )}
                    {CAMPO_GRANDE_NEIGHBORHOODS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-1 md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">UF</label>
                  <select
                    value={addressUf}
                    onChange={(e) => {
                      const nextUf = e.target.value;
                      if (!UNLOCKED_PROFILE_UFS.includes(nextUf)) return;
                      setAddressUf(nextUf);
                      const allowedCities = UNLOCKED_PROFILE_CITIES_BY_UF[nextUf] ?? [];
                      setAddressCity(allowedCities[0] ?? '');
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-900 focus:border-logo-purple focus:outline-none"
                  >
                    {BRAZIL_STATES.map((st) => {
                      const unlocked = UNLOCKED_PROFILE_UFS.includes(st.uf);
                      return (
                        <option key={st.uf} value={st.uf} disabled={!unlocked}>
                          {st.uf} - {st.name}
                          {!unlocked ? ' (em breve)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="col-span-1 md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">Cidade</label>
                  <select
                    value={addressCity}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      const allowedCities = UNLOCKED_PROFILE_CITIES_BY_UF[addressUf] ?? [];
                      if (!allowedCities.includes(nextCity)) return;
                      setAddressCity(nextCity);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-900 focus:border-logo-purple focus:outline-none"
                  >
                    {getCitiesByUF(addressUf).map((cityName) => {
                      const unlocked = (UNLOCKED_PROFILE_CITIES_BY_UF[addressUf] ?? []).includes(
                        cityName
                      );
                      return (
                        <option key={cityName} value={cityName} disabled={!unlocked}>
                          {cityName}
                          {!unlocked ? ' (em breve)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
              {cepFeedback && (
                <p className="text-[11px] font-semibold text-amber-800">{cepFeedback}</p>
              )}
            </div>

            {stage2Error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {stage2Error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] font-semibold text-slate-600">
                Se você for apenas fazer propostas agora, salve a Etapa 2. Para anunciar veículos, preencha também a Etapa 3 abaixo.
              </p>
              <button
                type="button"
                disabled={savingStage2}
                onClick={handleSaveStage2}
                className="inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-4 py-2.5 text-xs font-extrabold uppercase text-white transition hover:bg-logo-purple-light disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingStage2 ? 'Salvando Etapa 2...' : 'Confirmar Etapa 2 (Liberar Propostas)'}
              </button>
            </div>
          </section>

          {/* 3. Cadastro Ouro — Validação Completa (CNH Digital, Placa/RENAVAM e Reconhecimento Facial) */}
          <div id="etapa-3" className="space-y-6">
          <section className="space-y-4 rounded-2xl border-2 border-yellow-500/70 bg-yellow-100/70 p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-yellow-900 sm:text-[15px]">
                <FileText className="h-4 w-4" />
                3 - Ouro
              </h2>
              <span className="rounded-full bg-yellow-500 px-2.5 py-0.5 text-[11px] font-extrabold text-yellow-950">
                Obrigatório para anunciar ou fechar compra
              </span>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleImportCnhPdf}
                className="sr-only"
              />
              <button
                type="button"
                disabled={parsingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-logo-purple px-5 py-3 text-[15px] font-extrabold text-white transition hover:bg-logo-purple-light disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {parsingPdf ? 'Lendo PDF da CNH...' : 'Importar PDF da CNH'}
              </button>

              <p className="text-[15px] font-semibold text-slate-800">
                Importe o PDF fornecido pela CNH Digital.
              </p>
            </div>

            {pdfFeedback && (
              <p className="text-xs font-semibold text-logo-purple">{pdfFeedback}</p>
            )}

            {/* Documentos reconhecidos automaticamente do PDF da CNH */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">RG</label>
                <input
                  type="text"
                  value={rg}
                  onChange={(e) => setRg(e.target.value)}
                  placeholder="Extraído da CNH"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">CPF</label>
                <input
                  type="text"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Local (Cidade - UF)
                </label>
                <input
                  type="text"
                  value={localCityUf}
                  onChange={(e) => setLocalCityUf(e.target.value)}
                  placeholder="Ex: Campo Grande, MS"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Data de Nascimento
                </label>
                <input
                  type="text"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  placeholder="DD/MM/AAAA"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] font-semibold text-slate-900"
                />
              </div>
            </div>

            {cnhImageDataUrl && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <p className="mb-1.5 text-xs font-bold text-slate-600">
                  Imagem da CNH Digital ({cnhFileName || 'CNH importada'})
                </p>
                <img
                  src={cnhImageDataUrl}
                  alt="CNH Digital importada"
                  className="h-auto w-full rounded-lg border border-slate-100 object-contain"
                />
              </div>
            )}

            {/* Foto da Placa, Número da Placa e Código RENAVAM */}
            <div className="rounded-xl border border-logo-purple/20 bg-uva-50/40 p-3.5">
              <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-logo-purple">
                Dados da Placa e RENAVAM (para anunciantes e conclusão de compra)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Número da Placa
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="Ex: ABC1D23"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-extrabold uppercase tracking-wider text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Código RENAVAM
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    value={renavam}
                    onChange={(e) => setRenavam(e.target.value.replace(/\D/g, '').slice(0, 11))}
                    placeholder="11 dígitos"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Foto da Placa
                  </label>
                  <input
                    ref={platePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePlatePhotoChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => platePhotoInputRef.current?.click()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-logo-purple/35 bg-white px-3 py-2 text-xs font-extrabold text-logo-purple transition hover:bg-logo-purple hover:text-white"
                  >
                    <Camera className="h-4 w-4" />
                    {platePhotoDataUrl ? 'Trocar foto da placa' : 'Enviar foto da placa'}
                  </button>
                </div>
              </div>

              {platePhotoDataUrl && (
                <div className="mt-3 flex items-center gap-3">
                  <img
                    src={platePhotoDataUrl}
                    alt="Foto da placa do veículo"
                    className="h-16 w-28 rounded-lg border border-slate-200 object-cover"
                  />
                  <span className="text-xs font-bold text-emerald-700">
                    Foto da placa anexada com sucesso.
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Reconhecimento Facial Gratuito com Armação Oval (liberado somente após preencher Etapas 1, 2 e CNH) */}
          {(() => {
            const missingSteps: string[] = [];
            if (!fullName.trim()) missingSteps.push('Nome completo');
            if (!email.trim()) missingSteps.push('E-mail');
            if (whatsapp.replace(/\D/g, '').length < 10) missingSteps.push('WhatsApp com DDD');
            if (!whatsappVerified) missingSteps.push('Confirmar WhatsApp por código');
            if (!street.trim()) missingSteps.push('Rua');
            if (!streetNumber.trim()) missingSteps.push('Nº');
            if (!neighborhood.trim()) missingSteps.push('Bairro');
            if (!addressUf.trim() || !addressCity.trim()) missingSteps.push('UF / Cidade');
            if (!cnhImageDataUrl) missingSteps.push('Importar PDF da CNH Digital');
            const canStartFacial = missingSteps.length === 0;

            return (
          <section className="space-y-4 rounded-2xl border border-logo-purple/25 bg-logo-purple/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-logo-purple sm:text-[15px]">
                <ScanFace className="h-5 w-5" />
                Reconhecimento Facial (Comparação com a foto da CNH)
              </h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-logo-purple">
                IA Gratuita no Navegador
              </span>
            </div>

            {!canStartFacial && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
                Preencha todos os campos obrigatórios antes de liberar o reconhecimento facial:{' '}
                <span className="text-red-700">{missingSteps.join(', ')}</span>.
              </div>
            )}

            <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${!canStartFacial ? 'opacity-60' : ''}`}>
              {/* Câmera com Armação Oval */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-950 p-4 text-white">
                <div className="relative aspect-[3/4] w-full max-w-[280px] overflow-hidden rounded-2xl bg-slate-900">
                  {cameraActive ? (
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-full w-full -scale-x-100 object-cover"
                    />
                  ) : selfieDataUrl ? (
                    <img
                      src={selfieDataUrl}
                      alt="Foto do rosto capturada"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-xs text-slate-400">
                      <Camera className="mb-2 h-8 w-8 text-logo-green" />
                      <span>Clique em &ldquo;Iniciar Câmera&rdquo; e encaixe seu rosto na armação oval</span>
                    </div>
                  )}

                  {/* Armação Oval de Enquadramento Facial */}
                  <svg
                    viewBox="0 0 300 400"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <mask id="oval-face-mask">
                        <rect width="300" height="400" fill="white" />
                        <ellipse cx="150" cy="195" rx="95" ry="132" fill="black" />
                      </mask>
                    </defs>
                    <rect
                      width="300"
                      height="400"
                      fill="rgba(0,0,0,0.52)"
                      mask="url(#oval-face-mask)"
                    />
                    <ellipse
                      cx="150"
                      cy="195"
                      rx="95"
                      ry="132"
                      fill="none"
                      stroke="#92d40a"
                      strokeWidth="4"
                      strokeDasharray="10 6"
                    />
                  </svg>

                  <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-[11px] font-bold text-logo-green">
                    Encaixe o rosto na armação oval
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {!cameraActive ? (
                    <button
                      type="button"
                      disabled={!canStartFacial}
                      onClick={handleStartCamera}
                      className="inline-flex items-center gap-2 rounded-xl bg-logo-green px-4 py-2.5 text-sm font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Camera className="h-4 w-4" />
                      {selfieDataUrl ? 'Tirar nova foto' : 'Iniciar Câmera'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleCaptureAndCompare}
                        className="inline-flex items-center gap-2 rounded-xl bg-logo-green px-5 py-2.5 text-sm font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                      >
                        <ScanFace className="h-4 w-4" />
                        Fotografar e Validar Rosto
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="rounded-xl bg-white/15 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/25"
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                </div>

                {cameraError && (
                  <p className="mt-2 text-center text-xs font-semibold text-red-400">
                    {cameraError}
                  </p>
                )}
              </div>

              {/* Resultado do Reconhecimento Facial */}
              <div className="flex flex-col justify-center space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="text-[15px] font-extrabold text-slate-900">
                  Resultado da Validação Facial
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Ao fotografar seu rosto dentro da armação oval, o sistema compara automaticamente os
                  pontos faciais da sua foto com o rosto presente no PDF da sua CNH Digital.
                </p>

                {comparingFaces && (
                  <div className="flex items-center gap-2 rounded-xl bg-uva-50 p-3 text-xs font-bold text-logo-purple">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Comparando sua face com a foto do PDF da CNH Digital...
                  </div>
                )}

                {faceResult && !comparingFaces && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs font-semibold ${
                      faceResult.matched && faceResult.similarityPercent >= 50
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-red-300 bg-red-50 text-red-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-extrabold">
                      {faceResult.matched && faceResult.similarityPercent >= 50 ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                      )}
                      <span>
                        {faceResult.matched && faceResult.similarityPercent >= 50
                          ? `Reconhecimento Facial Aprovado (${faceResult.similarityPercent}%)`
                          : `Não Aprovado (${faceResult.similarityPercent}% — mínimo 50%)`}
                      </span>
                    </div>
                    <p className="mt-1">{faceResult.message}</p>
                    {(!faceResult.matched || faceResult.similarityPercent < 50) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelfieDataUrl('');
                          setFaceResult(null);
                          void handleStartCamera();
                        }}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-red-700"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Tirar foto novamente
                      </button>
                    )}
                  </div>
                )}

                {selfieDataUrl && cnhImageDataUrl && !comparingFaces && (
                  <button
                    type="button"
                    onClick={async () => {
                      setComparingFaces(true);
                      try {
                        const res = await compareSelfieWithCnhImage(selfieDataUrl, cnhImageDataUrl);
                        setFaceResult(res);
                        if (res.matched) {
                          window.sessionStorage.setItem('mp_face_validated', 'true');
                          window.dispatchEvent(new Event('mp-profile-updated'));
                        }
                      } finally {
                        setComparingFaces(false);
                      }
                    }}
                    className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-logo-purple/30 bg-uva-50 px-3 py-1.5 text-xs font-bold text-logo-purple hover:bg-uva-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reavaliar comparação facial
                  </button>
                )}
              </div>
            </div>
          </section>
            );
          })()}
          </div>

          {saveError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
              {saveError}
            </div>
          )}
          {saveMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              {saveMessage}
            </div>
          )}

          <div className="flex flex-col items-end gap-1.5">
            {(whatsapp.replace(/\D/g, '').length < 10 || !whatsappVerified) && (
              <p className="text-xs font-semibold text-amber-700">
                Confirme seu WhatsApp por código de 6 dígitos na Etapa 2 para liberar o salvamento completo.
              </p>
            )}
            {!(faceResult?.matched && (faceResult.similarityPercent ?? 0) >= 50) && (
              <p className="text-xs font-semibold text-red-700">
                Reconhecimento facial obrigatório (mínimo 50% de compatibilidade com a CNH) para concluir a Etapa 3.
              </p>
            )}
            <button
              type="submit"
              disabled={
                saving ||
                !fullName.trim() ||
                !email.trim() ||
                whatsapp.replace(/\D/g, '').length < 10 ||
                !whatsappVerified ||
                !street.trim() ||
                !streetNumber.trim() ||
                !neighborhood.trim() ||
                !cnhImageDataUrl ||
                !(faceResult?.matched && (faceResult.similarityPercent ?? 0) >= 50)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-logo-green px-6 py-3.5 text-[15px] font-extrabold text-logo-purple-950 shadow-xs transition hover:bg-logo-green-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Salvando no banco de dados...' : 'Salvar Cadastro Completo (Etapas 1, 2 e 3)'}
            </button>
          </div>
        </form>
      </div>

      {/* Caixa pequena de confirmação após concluir a Etapa 2 */}
      {showStage2ReadyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowStage2ReadyModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm rounded-2xl border-2 border-logo-green bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-logo-green/25 text-logo-purple">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              Você está apto a fazer propostas!
            </h3>
            <p className="mt-1.5 text-xs font-medium text-slate-600">
              Seu WhatsApp e endereço foram confirmados com sucesso. Agora você já pode enviar propostas em qualquer anúncio.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowStage2ReadyModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Continuar no perfil
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStage2ReadyModal(false);
                  router.push('/');
                }}
                className="rounded-xl bg-logo-green px-4 py-2 text-xs font-extrabold text-logo-purple-950 hover:bg-logo-green-hover"
              >
                Ir para anúncios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
