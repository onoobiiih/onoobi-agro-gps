# ONOOBI Agro GPS Pro — site e loja do Plus

Site do ONOOBI Agro GPS Pro (mod + app de GPS agrícola para Farming Simulator 25). Faz quatro coisas:

- mostra a página de apresentação;
- vende o **ONOOBI Plus** (mensal ou anual);
- emite e confere as licenças;
- entrega o download do pacote e o app para testar no navegador.

Usa Node.js 18 ou mais novo e não tem dependências: não precisa de `npm install`.

## Páginas
| Endereço | O que é |
|---|---|
| `/` | Apresentação, comparação Grátis × Plus, preços e perguntas |
| `/comprar` | Checkout (plano, moeda, forma de pagamento, e-mail) |
| `/sucesso` | Confirmação do pedido e chave da licença |
| `/conta` | Validade, pagamentos e cancelamento da renovação |
| `/download` | Pacote `.zip` (mod + ponte + app já apontando para este site) |
| `/app` | O app com simulador; os recursos Plus ficam liberados para teste |
| `/admin` | Painel: conferir Zelle, licenças, pedidos, cortesias (senha `ADMIN_PASSWORD`) |

## Formas de pagamento
Cada forma só aparece no site quando as variáveis dela estão preenchidas.

| Forma | Variáveis | Renovação | Aviso automático (webhook) |
|---|---|---|---|
| Stripe (cartão, Apple/Google Pay) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | automática | `/api/webhooks/stripe` — eventos `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted` |
| Mercado Pago cartão | `MP_ACCESS_TOKEN` | automática | `/api/webhooks/mercadopago` — tópicos Pagamentos, Planos e assinaturas |
| Mercado Pago Pix/boleto | `MP_ACCESS_TOKEN` | não | o mesmo |
| PayPal | `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, `PAYPAL_ENV` | automática | `/api/webhooks/paypal` — `PAYMENT.SALE.COMPLETED`, `BILLING.SUBSCRIPTION.CANCELLED/SUSPENDED/EXPIRED` |
| Venmo (EUA) | as mesmas do PayPal | não | conferido na hora pela API |
| Zelle (EUA) | `ZELLE_RECIPIENT`, `ZELLE_NAME` | não | não existe: você confere no banco e confirma em `/admin` |

O site não confia no navegador: todo pagamento é conferido na API do provedor, ou pela assinatura do webhook no caso da Stripe, antes de liberar a licença. Os planos do PayPal são criados sozinhos na primeira venda. Use `PAYPAL_ENV=sandbox` para testar e `live` para vender.

Para testar no modo de teste, use as chaves de teste de cada provedor. O Zelle pode ser testado com o seu próprio e-mail em `ZELLE_RECIPIENT`.

## Licenças
- A chave tem o formato `ONB-XXXX-XXXX-XXXX-XXXX`. O app troca a chave por um token assinado (Ed25519) e confere a assinatura com a chave pública embutida pelo site.
- O token vale até o fim do período pago, mais 3 dias de tolerância. Sem internet, o app continua liberado até essa data.
- O app renova o token a cada 6 horas quando está online. Uma licença desativada no `/admin` deixa de valer na próxima renovação.
- A chave de assinatura é criada no primeiro início e guardada no banco. Também pode ser fixada em `LICENSE_PRIVATE_KEY` (PEM).
- Ativando no app conectado à ponte, a ponte guarda a licença e as outras telas pareadas recebem o Plus.

## Banco de dados
Com `DATABASE_URL`, os dados ficam na tabela `onoobi_site_kv` do PostgreSQL. Ela pode ficar no mesmo banco de outro projeto sem conflito. O cliente PostgreSQL é próprio (SCRAM-SHA-256, SSL).

Sem `DATABASE_URL`, os dados vão para `./data/site.json`. Isso serve só para testes: no Render, o disco é apagado a cada deploy.

## Render
O `render.yaml` cria o serviço web **onoobi-agro-gps** (Node, região Virginia). Ele fica separado do outro projeto, no mesmo workspace. Para configurar:

1. Em **Environment**, preencha `DATABASE_URL` com a *Internal Database URL* do Postgres e as variáveis de pagamento que for usar.
2. Cadastre os webhooks com o endereço do site: `https://onoobi-agro-gps.onrender.com/api/webhooks/...`.
3. No plano grátis o serviço “dorme” depois de alguns minutos sem visitas, e o primeiro acesso demora uns segundos. Os provedores repetem os avisos de pagamento, então nada se perde. Para vender sem espera, use o plano Starter.

## Atualizar o app
`sh scripts/sync-app.sh ../agronav` recompila o app e atualiza `app/` e `download/`. Depois é só enviar para o GitHub: o Render publica sozinho.

## Testes
`npm test` sobe o site com as APIs de pagamento simuladas e testa:

- Stripe: webhook assinado, renovação e cancelamento;
- Mercado Pago: assinatura, pagamento recorrente e Pix;
- PayPal e Venmo: confere na API e recusa valor ou ID errados;
- Zelle com confirmação no admin;
- licença: ativar, renovar, rejeitar token adulterado e revogar;
- download e páginas.

Para testar também com o PostgreSQL: `TEST_DATABASE_URL=postgres://... npm test`.
