import { NextRequest, NextResponse } from 'next/server';

interface PlateBox {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

interface PlateRecognizerResult {
  plate?: string;
  score?: number;
  box?: PlateBox;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; mimeType: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mimeType = match[1] || 'image/jpeg';
  const buffer = Buffer.from(match[2], 'base64');
  return {
    blob: new Blob([buffer], { type: mimeType }),
    mimeType,
  };
}

async function fetchImageAsBlob(
  imageUrl: string
): Promise<{ blob: Blob; mimeType: string; dataUrl?: string }> {
  if (imageUrl.startsWith('data:')) {
    const parsed = dataUrlToBlob(imageUrl);
    if (!parsed) {
      throw new Error('Imagem em formato data URL inválido.');
    }
    return parsed;
  }

  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Não foi possível baixar a imagem (${res.status}).`);
  }
  const contentType = res.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return {
    blob: new Blob([buffer], { type: contentType }),
    mimeType: contentType,
    dataUrl: `data:${contentType};base64,${buffer.toString('base64')}`,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const imageUrl = String(body.imageUrl ?? '').trim();

    if (!imageUrl) {
      return NextResponse.json({ error: 'imageUrl é obrigatório.' }, { status: 400 });
    }

    const directToken = process.env.PLATE_RECOGNIZER_TOKEN?.trim();
    const supabaseUrl = (
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.PLATE_RECOGNIZER_SUPABASE_URL
    )?.trim();
    const supabaseAnonKey = (
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.PLATE_RECOGNIZER_SUPABASE_ANON_KEY
    )?.trim();

    if (!directToken && (!supabaseUrl || !supabaseAnonKey)) {
      return NextResponse.json(
        {
          error:
            'API de detecção de placas não configurada. Defina PLATE_RECOGNIZER_TOKEN no .env.local (ou nos Secrets da Edge Function plate-check no Supabase).',
        },
        { status: 500 }
      );
    }

    const { blob, mimeType, dataUrl } = await fetchImageAsBlob(imageUrl);
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const formData = new FormData();
    formData.append('upload', blob, `vehicle-photo.${ext}`);
    formData.append('regions', 'br');

    let apiResponse: Response;
    if (directToken) {
      apiResponse = await fetch('https://api.platerecognizer.com/v1/plate-reader/', {
        method: 'POST',
        headers: {
          Authorization: `Token ${directToken}`,
        },
        body: formData,
      });
    } else {
      const fnName = process.env.PLATE_RECOGNIZER_SUPABASE_URL ? 'super-service' : 'plate-check';
      const endpoint = `${supabaseUrl!.replace(/\/$/, '')}/functions/v1/${fnName}`;
      apiResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseAnonKey}`,
          apikey: supabaseAnonKey!,
        },
        body: formData,
      });
    }

    const rawText = await apiResponse.text();
    let parsed: { results?: PlateRecognizerResult[]; error?: string } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: `Resposta inválida da API de placas (${apiResponse.status}).` },
        { status: 502 }
      );
    }

    if (!apiResponse.ok) {
      return NextResponse.json(
        { error: parsed.error || `Erro na API de placas (${apiResponse.status}).` },
        { status: apiResponse.status }
      );
    }

    const results = Array.isArray(parsed.results) ? parsed.results : [];
    const plates = results
      .filter((r): r is PlateRecognizerResult & { box: PlateBox } => Boolean(r.box))
      .map((r) => ({
        plate: r.plate ?? '',
        score: r.score ?? 0,
        box: r.box,
      }));
    const boxes = plates.map((p) => p.box);

    return NextResponse.json({
      hasPlate: boxes.length > 0,
      plates,
      boxes,
      // Retorna dataUrl quando a foto original for externa para o canvas pintar sem erro de CORS
      imageDataUrl: boxes.length > 0 && dataUrl ? dataUrl : undefined,
    });
  } catch (err) {
    const causeCode =
      err instanceof Error && 'cause' in err && err.cause && typeof err.cause === 'object'
        ? (err.cause as { code?: string }).code
        : undefined;
    if (causeCode === 'ENOTFOUND') {
      return NextResponse.json(
        {
          error:
            'Servidor antigo do Supabase (delmar-vendeseucarro) está fora do ar. Adicione PLATE_RECOGNIZER_TOKEN no arquivo .env.local para consultar a API Plate Recognizer diretamente.',
        },
        { status: 502 }
      );
    }
    const message = err instanceof Error ? err.message : 'Erro ao verificar placa na imagem.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
