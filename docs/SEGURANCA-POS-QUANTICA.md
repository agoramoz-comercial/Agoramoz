# Segurança pós-quântica

«Encriptação quântica» no sentido literal (distribuição quântica de chaves, QKD) exige fibra e hardware dedicados e não se aplica a um website. O que protege o AGORAMOZ de computadores quânticos futuros é a **criptografia pós-quântica**:
- chaves simétricas e hashes com 256 bits, porque o algoritmo de Grover reduz a força para metade;
- troca de chaves e assinaturas com algoritmos que resistem ao algoritmo de Shor (ML-KEM, ML-DSA).

## Inventário (7/12/2026)

| Camada | O que usa | Risco quântico | Estado |
|---|---|---|---|
| TLS do website e da consola (Vercel) | TLS 1.3, AES-256-GCM. Aceita a troca híbrida **X25519MLKEM768** (teste: ligação com só esse grupo oferecido foi aceite) | Baixo: protegido contra «guardar agora, decifrar depois» | ✅ |
| Links assinados (enquadramento, Cívico, inquéritos) | HMAC-SHA256, segredos ≥ 32 caracteres, `timingSafeEqual`, HKDF-SHA256 | Baixo: 128 bits efectivos pós-Grover | ✅ |
| Webhooks (Cal.com, n8n) | HMAC-SHA256 / segredo partilhado ≥ 32 caracteres | Baixo | ✅ |
| Contagem de visitas | HMAC-SHA256 diário, sem guardar IP | Baixo | ✅ |
| Palavras-passe (Supabase Auth) | bcrypt | Baixo: o Grover não ajuda contra hashes lentos | ✅ |
| Sessões (Supabase Auth, JWT) | Assinatura do JWT gerida pela Supabase | **Médio a longo prazo**: assinaturas clássicas caem com o Shor. As sessões duram pouco, por isso o risco é só futuro | ⏳ depende da Supabase |
| Base de dados (Supabase) | Cifrada em repouso com AES-256 pela Supabase; ligação TLS | Baixo para os dados; a troca de chaves do lado da Supabase não foi testada (o host está bloqueado neste ambiente) | ⏳ verificar |
| Cabeçalhos | HSTS 2 anos, CSP (em modo de relatório), `no-store` na consola, `no-referrer` nos links com token | n/a | ✅ (CSP por impor) |

## Barreira no código

`lib/seguranca/pos-quantica.test.ts` falha se alguém:
- usar MD5 ou SHA-1;
- gerar segredos, tokens ou chaves com `Math.random`;
- aceitar um `*_SECRET` com menos de 32 caracteres.

## Próximos passos

1. **Impor a CSP:** hoje está em `Report-Only`. Passar a impor depois de rever os relatórios em `/api/csp-report`.
2. **HSTS com `includeSubDomains; preload`:** só depois de confirmar que todos os subdomínios servem HTTPS.
3. **JWT da Supabase:** passar para as chaves assimétricas novas da Supabase (JWT signing keys) e adoptar ML-DSA quando a Supabase o oferecer.
4. **Campos pessoais cifrados na aplicação** (contactos, notas) com AES-256-GCM: pede uma migração da base e a aprovação do fundador.
5. **Rodar os segredos expostos** durante o desenvolvimento (chave da NVIDIA e tokens da Supabase).

## Dados pessoais cifrados (0027)

O nome, o e-mail e o telefone dos contactos são cifrados na aplicação com **AES-256-GCM** (`lib/seguranca/cifra.ts`) antes de chegarem à base.
- **Chave:** `CRM_CIFRA_CHAVE`, com 32 bytes em base64 (`openssl rand -base64 32`), só na Vercel. Duas chaves derivadas por HKDF-SHA256: uma para cifrar e outra para o índice.
- **Perder a chave é perder os dados.** Guarde uma cópia num cofre fora da Vercel.
- **Duplicados:** `normalized_email` passa a `HMAC-SHA256@domínio`. A base deduplica e liga à organização sem ver o endereço.
- **Leitura:** os clientes Supabase do servidor decifram as respostas, por isso os ecrãs, as exportações e a pesquisa vêem o texto em claro. Um valor que não abre aparece como «[ilegível]».
- **Pesquisa:** a procura de contactos faz-se na aplicação, depois de decifrar, até 5000 contactos.
- **Sem chave**, nada se cifra e tudo funciona como antes.

### Ligar, por esta ordem
1. Aplicar a migração `0027_cifra_contactos.sql`.
2. Publicar o código.
3. Criar `CRM_CIFRA_CHAVE` na Vercel (Production) e publicar de novo.
4. Em `/admin/contactos`, a administração carrega em «Cifrar contactos existentes».

### Limites
- As respostas em bruto já gravadas (`responses.payload`) são imutáveis por desenho e ficam como estão. As novas já chegam cifradas.
- A base deixa de ordenar os contactos pelo nome.
