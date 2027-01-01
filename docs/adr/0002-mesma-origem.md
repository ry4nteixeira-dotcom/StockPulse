# Frontend e API na mesma origem

**Contexto.** `workers.dev` e `onrender.com` são sites diferentes. Um cookie entre eles
seria de terceiros, que vários navegadores bloqueiam.

**Decisão.** Um Cloudflare Worker serve o frontend e encaminha `/api/*` à API. Ele envia
um segredo e o IP do cliente; com o segredo configurado, a API recusa o resto, menos
`/health`. Em desenvolvimento, o proxy do Vite faz o mesmo papel de origem única.

**Consequências.** Não há CORS em produção e o cookie pode ser `__Host-` e `SameSite=Lax`.
O segredo precisa ser o mesmo nos dois provedores.
