# Status da implementação do chatbot - ValeSense

## Resumo executivo

O backend do chatbot foi implementado nas três partes previstas:

- Parte 1: integração opcional com a API do Groq e variáveis de ambiente.
- Parte 2: tipos, busca de dados, prompt seguro e plano B por regras.
- Parte 3: rota `POST /api/chat`, validação, autenticação e limite por usuário.

O projeto não possui front-end nesta workspace. Também não existe seed de dados climático, previsão, alerta ou mercado, portanto o banco pode continuar respondendo com seções vazias até esses dados serem cadastrados.

## O que já está pronto

### Variáveis e cliente do Groq

- `GROQ_API_KEY`, `AI_MODEL`, `AI_BASE_URL` e `AI_TIMEOUT_MS` foram adicionados ao ambiente.
- A base padrão do Groq é `https://api.groq.com/openai/v1`.
- O timeout padrão é `15000` ms.
- `GROQ_API_KEY=` e `AI_MODEL=` vazios são aceitos sem impedir a inicialização da API.
- Sem chave ou modelo, o cliente não chama a rede e permite o plano B por regras.
- Falha de rede, timeout, resposta vazia e respostas HTTP não exitosas produzem `null`.
- O cliente envia `max_tokens: 400` e não registra a chave ou o conteúdo da conversa.

Arquivos:

- `src/config/env.ts`
- `.env.example`
- `src/modules/chat/llm-client.ts`

### Dados disponíveis ao chatbot

- Produtor/exportador: apenas sensores, leituras, previsões e alertas das próprias propriedades, além do mercado da uva.
- Administrador: dados globais, com registro administrativo do acesso.
- Analista: somente médias gerais do clima das últimas 24 horas e dados recentes do mercado da uva.
- O usuário da sessão vem de `request.user.id`; nenhum ID de usuário vem da mensagem.
- Textos vindos do banco são sanitizados antes de entrar no prompt.
- O sistema informa explicitamente quando uma seção está vazia.
- O mercado não mostra moeda, pois o modelo não possui esse campo.

Arquivos:

- `src/modules/chat/chat-types.ts`
- `src/modules/chat/chat-data.ts`
- `src/modules/chat/chat-prompt.ts`

### Plano B por regras

O plano B identifica perguntas sobre:

- alertas;
- previsões;
- temperatura, umidade e clima;
- mercado e preço da uva;
- ajuda e saudação.

Quando não entende uma pergunta ou detecta uma tentativa de injeção, responde com uma ajuda ou com “Não entendi a pergunta”, sem buscar dados de outro usuário.

Arquivos:

- `src/modules/chat/chat-rules.ts`

### Rota backend

Foi criada a rota:

```text
POST /api/chat
```

Comportamento:

- exige login por meio de `authenticate`;
- aplica limite de 20 mensagens por usuário a cada 10 minutos;
- aceita apenas `message` e `history`;
- limita `message` a 500 caracteres;
- limita `history` a 6 itens;
- aceita apenas os papéis de histórico `user` e `assistant`;
- rejeita campos extras com `400`;
- retorna respostas da IA com `source: "ia"`;
- retorna respostas das regras com `source: "regras"`;
- usa o usuário da sessão, nunca um ID do corpo da requisição.

Arquivos:

- `src/modules/chat/chat.service.ts`
- `src/modules/chat/chat-rate-limit.ts`
- `src/modules/chat/chat.routes.ts`
- `src/modules/chat/chat.module.ts`
- `src/app.ts`

## Contrato da API

### Requisição

```http
POST /api/chat
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "message": "Qual a temperatura agora?",
  "history": [
    {
      "role": "user",
      "content": "Oi"
    },
    {
      "role": "assistant",
      "content": "Olá"
    }
  ]
}
```

### Respostas

Sucesso:

```json
{
  "reply": "Texto da resposta",
  "source": "ia"
}
```

Plano B:

```json
{
  "reply": "Texto da resposta",
  "source": "regras"
}
```

Erros:

- `400`: dados inválidos;
- `401`: login ausente ou token inválido;
- `429`: limite de mensagens excedido;
- `500`: erro interno genérico.

## Testes já implementados

Foram adicionados:

- `tests/chat.test.ts`
- `tests/llm-client.test.ts`
- `tests/chat-routes.test.ts`

Também continuam os testes existentes:

- `tests/ownership.test.ts`
- `tests/otp.test.ts`

Cobertura atual:

- escopo agregado do analista;
- sanitização de texto vindo do banco;
- seções vazias;
- respostas por regras;
- cliente do Groq com servidor HTTP falso;
- validação da rota;
- autenticação falsa;
- limite por usuário;
- erros sem vazamento de detalhes;
- ausência de mensagens e respostas nos logs dos testes;
- propriedade de dados e OTP.

## Validações já realizadas

Comandos aprovados:

```powers
npm run check
npm run build
npm test
```

Resultado atual:

- 44 testes aprovados;
- 0 testes falhando;
- 7 suítes executadas.

O ambiente do Groq vazio também foi validado:

- `GROQ_API_KEY=""` é aceito;
- `AI_MODEL=""` é aceito;
- `AI_BASE_URL=""` volta para `https://api.groq.com/openai/v1`;
- `AI_TIMEOUT_MS` volta para `15000`.

Smoke test da rota sem banco real:

- sem token: `401`;
- com token inválido: `401`;
- o servidor temporário foi encerrado após o teste.

## O que falta implementar

### 1. Front-end da janela de chat

Não existe front-end nesta workspace. Falta criar ou integrar:

- campo de mensagem;
- área de histórico;
- perguntas sugeridas;
- chamada para `POST /api/chat`;
- envio do token no cabeçalho `Authorization`;
- reenvio do histórico do cliente;
- limite visual de mensagem;
- indicação de estado de carregamento;
- indicação visual de `source: "ia"` ou `source: "regras"`;
- tratamento de `401`, `400`, `429` e `500`.

O `reply` recebido deve ser exibido com `textContent`, nunca com `innerHTML`.

### 2. Seed de dados sintéticos

Hoje o banco não possui os dados necessários para demonstrar bem o chatbot.

Ainda é necessário decidir e implementar com aprovação um seed que crie:

- usuários sintéticos;
- propriedades;
- talhões;
- sensores;
- leituras climáticas;
- previsões;
- alertas;
- dados de mercado da uva.

As senhas dos usuários do seed devem vir de variáveis de ambiente e não podem ser gravadas diretamente no código ou em arquivos versionados.

### 3. Configuração real do Groq

No ambiente local ou de produção falta:

```env
GROQ_API_KEY=<chave real obtida pelo integrante autorizado>
AI_MODEL=<modelo disponível na conta>
AI_BASE_URL=https://api.groq.com/openai/v1
AI_TIMEOUT_MS=15000
```

Não colocar a chave real no repositório, no documento ou no histórico do projeto.

### 4. Validação com banco real

Ainda precisam ser executados:

- migration ou estado atual do banco;
- consulta real a sensores;
- consulta real a leituras;
- consulta real a previsões;
- consulta real a alertas;
- consulta real ao mercado da uva;
- testes com produtores diferentes;
- teste do fluxo real de login e OTP;
- teste do filtro de propriedade;
- teste do limite de usuário da rota.

### 5. Validação com Groq real

Ainda falta:

- chamar o modelo real;
- confirmar o nome exato do modelo disponível;
- confirmar resposta, timeout e limite do plano gratuito;
- validar o plano B em caso de `429`;
- verificar custo, latência e limites da conta.

### 6. Decisão do grupo sobre o analista

O comportamento atual foi definido como:

- o analista recebe somente médias gerais de clima;
- o analista não recebe sensores individuais;
- o analista não recebe propriedades individuais;
- o analista não recebe previsões ou alertas;
- o analista recebe dados agregados de mercado.

Essa política precisa ser confirmada oficialmente pelo grupo.

## Comandos para o grupo testar

Instalar dependências já existentes:

```powers
npm install
npm run db:generate
```

Não rode migrations ou seed sem a aprovação e preparação do banco.

Compilar e testar:

```powers
npm run check
npm run build
npm test
```

Executar a API em ambiente local:

```powers
npm run dev
```

Com o servidor em execução, testar autenticação com:

```text
POST http://localhost:3333/api/chat
```

Sem token, a resposta esperada é `401`.

Com token válido:

```json
{
  "message": "Qual a temperatura e a umidade agora?"
}
```

A resposta esperada é `200`, com `source: "ia"` ou `source: "regras"`.

## Checklist recomendado antes da entrega

- [ ] Criar branch separada para o chatbot.
- [ ] Confirmar a política de dados do analista.
- [ ] Criar seed sintético aprovado pelo grupo.
- [ ] Configurar `.env` local sem versionar segredos.
- [ ] Testar login e obter token válido.
- [ ] Testar o chat com usuário produtor.
- [ ] Testar o chat com analista.
- [ ] Testar o chat com administrador.
- [ ] Confirmar que dados de outro usuário não são exibidos.
- [ ] Testar campos extras e histórico inválido.
- [ ] Testar limite de 20 mensagens por usuário.
- [ ] Testar plano B sem chave.
- [ ] Testar plano B com erro ou timeout da IA.
- [ ] Testar integração real com Groq.
- [ ] Criar a janela de chat no front.
- [ ] Mostrar o texto recebido com `textContent`.
- [ ] Executar `npm run check`, `npm run build` e `npm test`.
- [ ] Confirmar que nenhum `.env`, chave real ou conteúdo de conversa foi enviado ao repositório.

## Responsabilidades sugeridas para o grupo

### Backend

- Validar a rota com banco real.
- Validar permissões de produtores, analistas e administradores.
- Revisar os dados que entram no prompt.
- Implementar ou confirmar o seed.
- Testar o plano B e o limite por usuário.

### Front-end

- Integrar autenticação e token.
- Criar a janela do chat.
- Implementar histórico.
- Renderizar respostas com `textContent`.
- Tratar respostas `401`, `400`, `429` e `500`.

### Segurança

- Confirmar que nenhuma chave foi commitada.
- Confirmar que os logs não registram mensagens ou respostas.
- Confirmar o isolamento dos dados por usuário.
- Confirmar que campos extras não podem alterar usuário ou escopo.
- Confirmar o uso de dados sintéticos nos testes e demonstrações.

## Itens ainda não validados

- Consulta contra PostgreSQL real.
- Vazamento ou ausência de dados reais em diferentes perfis.
- Chamada real ao Groq.
- Nome real do modelo disponível na conta.
- Funcionamento completo da janela de chat no front.
- Seed real de dados sintéticos.
- Política definitiva do analista.
