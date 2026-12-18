// Edge Function do Supabase (Deno) para detecção de placas via Plate Recognizer
// Deploy: supabase functions deploy plate-check
// Secret: supabase secrets set PLATE_RECOGNIZER_TOKEN=seu_token_aqui

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const token = Deno.env.get('PLATE_RECOGNIZER_TOKEN')?.trim();
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'PLATE_RECOGNIZER_TOKEN não configurado nos Secrets do Supabase.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const formData = await req.formData();
    const upload = formData.get('upload');
    if (!upload) {
      return new Response(
        JSON.stringify({ error: 'Campo upload (imagem) obrigatório.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const forward = new FormData();
    forward.append('upload', upload);
    forward.append('regions', 'br');

    const res = await fetch('https://api.platerecognizer.com/v1/plate-reader/', {
      method: 'POST',
      headers: { Authorization: `Token ${token}` },
      body: forward,
    });

    const data = await res.text();
    return new Response(data, {
      status: res.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erro interno.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
