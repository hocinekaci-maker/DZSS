import Anthropic from '@anthropic-ai/sdk';
import { NextRequest } from 'next/server';
import { CHAT_CONFIG } from '@/lib/chat/config';
import { findFallbackAnswer } from '@/lib/chat/fallbackFaq';
import { createServerSupabase, isSupabaseConfiguredServer } from '@/lib/supabase/server';

// Rate limiter en mémoire (par identifiant utilisateur) : 30 messages / heure
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userKey: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(userKey);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(userKey, {
      count: 1,
      resetAt: now + CHAT_CONFIG.rateLimit.windowMs,
    });
    return { allowed: true, remaining: CHAT_CONFIG.rateLimit.maxMessagesPerHour - 1 };
  }
  if (entry.count >= CHAT_CONFIG.rateLimit.maxMessagesPerHour) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return {
    allowed: true,
    remaining: CHAT_CONFIG.rateLimit.maxMessagesPerHour - entry.count,
  };
}

export async function POST(req: NextRequest) {
  try {
    // 1. Vérification d'authentification
    let userKey = '';
    if (isSupabaseConfiguredServer()) {
      const supabase = await createServerSupabase();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return Response.json(
          { error: 'Connexion requise pour utiliser l’assistant.' },
          { status: 401 }
        );
      }
      userKey = user.id;
    } else {
      // En mode local sans Supabase configuré, on vérifie le jeton de session local transmis par le client
      const localUser = req.headers.get('x-sommet-user');
      if (!localUser) {
        return Response.json(
          { error: 'Connexion requise pour utiliser l’assistant.' },
          { status: 401 }
        );
      }
      userKey = `local:${localUser}`;
    }

    // 2. Rate limiting (30 messages/heure/compte)
    const rl = checkRateLimit(userKey);
    if (!rl.allowed) {
      return Response.json(
        {
          error:
            'Limite de 30 messages par heure atteinte pour ce compte. Réessayez plus tard ou utilisez le mode secours FAQ.',
          fallback: true,
        },
        { status: 429 }
      );
    }

    // 3. Validation de la requête
    const body = await req.json();
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const deepMode = Boolean(body.deepMode);
    const contextSummary = typeof body.contextSummary === 'string' ? body.contextSummary : '';
    const yourTurnLocked = Boolean(body.yourTurnLocked);

    if (!question) {
      return Response.json({ error: 'Question vide.' }, { status: 400 });
    }
    if (question.length > CHAT_CONFIG.limits.maxQuestionLength) {
      return Response.json(
        {
          error: `Question trop longue (max ${CHAT_CONFIG.limits.maxQuestionLength} caractères).`,
        },
        { status: 400 }
      );
    }

    // 4. Vérification de la clé API côté serveur
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === 'sk-ant-...') {
      const fallbackText = findFallbackAnswer(question, yourTurnLocked);
      return Response.json(
        {
          fallback: true,
          reason:
            'Clé API Anthropic non configurée côté serveur. Réponse fournie par le mode secours (FAQ du cours).',
          answer: fallbackText,
        },
        { status: 200 }
      );
    }

    const model = deepMode ? CHAT_CONFIG.models.deep : CHAT_CONFIG.models.fast;
    const maxTokens = deepMode
      ? CHAT_CONFIG.limits.maxOutputTokensDeep
      : CHAT_CONFIG.limits.maxOutputTokensFast;

    const client = new Anthropic({ apiKey });

    const userPrompt = [
      '=== CONTEXTE EXACT DU MOTEUR SOMMET ===',
      contextSummary.slice(0, 3000),
      yourTurnLocked
        ? 'IMPORTANT : Le mode "À vous de jouer" est actif et l’utilisateur n’a PAS encore soumis sa réponse. Ne révèle surtout pas la variable entrante ni la variable sortante.'
        : '',
      '=== QUESTION DE L’UTILISATEUR ===',
      question,
    ]
      .filter(Boolean)
      .join('\n\n');

    const stream = await client.messages.stream({
      model,
      max_tokens: maxTokens,
      system: CHAT_CONFIG.systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              const payload = JSON.stringify({ text: event.delta.text });
              controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erreur de streaming Claude';
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur serveur inattendue.';
    return Response.json(
      {
        fallback: true,
        reason: `Erreur API Anthropic (${message}). Bascule vers le mode secours FAQ.`,
        answer: findFallbackAnswer('', false),
      },
      { status: 200 }
    );
  }
}
