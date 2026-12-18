import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Health check endpoint for uptime monitoring and readiness probes.
 * Never exposes secrets or environment variable values.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'bloodlink-web',
      timestamp: new Date().toISOString(),
      integrations: {
        groqConfigured: Boolean(process.env.GROQ_API_KEY),
        supabaseConfigured: Boolean(
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ),
        mapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
      },
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      },
    }
  );
}
