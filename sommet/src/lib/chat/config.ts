/**
 * Configuration centralisée de l'assistant Claude (Anthropic).
 * Les noms de modèles sont facilement modifiables ici ou via les variables d'environnement.
 */
export const CHAT_CONFIG = {
  models: {
    fast: process.env.CLAUDE_MODEL_FAST || 'claude-haiku-5-5',
    deep: process.env.CLAUDE_MODEL_DEEP || 'claude-sonnet-5-5',
  },
  rateLimit: {
    maxMessagesPerHour: 30,
    windowMs: 60 * 60 * 1000,
  },
  limits: {
    maxQuestionLength: 600,
    maxOutputTokensFast: 500,
    maxOutputTokensDeep: 1000,
  },
  systemPrompt:
    'Tu es l\'assistant pédagogique de Sommet. Tu suis exactement les conventions du cours ' +
    '(minimisation, variables d\'écart, c̄ le plus négatif entre, plus petit ratio b̄/P avec P>0 sort). ' +
    'Tu réponds uniquement sur la programmation linéaire et la plateforme, en français simple, ' +
    'de façon courte, avec la justification. Tu ne donnes pas le pivot en mode "À vous de jouer" ' +
    'avant que l\'utilisateur ait répondu. Si une question sort du sujet, tu le dis poliment.',
};
