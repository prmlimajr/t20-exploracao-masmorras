# T20 — Exploração de Masmorras

Módulo do Foundry VTT (v13/v14) para o sistema Tormenta20: regras opcionais de exploração de masmorras (Regras Opcionais, cap. 4) num painel flutuante.

Uso pessoal: Tormenta20 e os textos dos livros são da Jambô Editora. Não compartilhe.

## O que faz

- **Ruídos & barulho**: categoria do grupo (Silencioso d8, Padrão d6, Barulhento d4, Estrondoso d3). O ícone do dado muda de forma conforme a categoria.
- **Passagem do tempo**: 6 segmentos por cena; ações Curta (+1), Longa (+2) e Muito longa (+6). Clique numa barra para marcar até ela; ao completar 6, o chat avisa que a cena passou (efeitos de cena terminam, fontes de luz se apagam).
- **Encontro aleatório**: rola o dado da categoria atual no chat (resultado 1 = encontro). Por padrão o ruído volta para Padrão depois da rolagem (configurável).
- **Rolagem liberada pelo mestre**: os jogadores só rolam o encontro depois que o mestre clica em *Liberar rolagem para os jogadores* (no modo compacto, o cadeado ao lado do dado). Cada liberação vale uma rolagem: o primeiro jogador que rolar a usa, e o dado volta a ficar travado. O mestre rola quando quiser, sem gastar a liberação. Os jogadores recebem um aviso quando a rolagem é liberada.

## Controles

Na barra de controles de Tokens (esquerda):

- <i>masmorra</i> **Painel de exploração**: abre/fecha o painel só para você. Jogadores só veem esse botão enquanto o mestre exibe o painel.
- <i>olho</i> **Mostrar/ocultar para todos** (mestre): abre o painel para toda a mesa, ou fecha para os jogadores.

**Versão compacta**: o botão ao lado do ✕ alterna entre o painel completo e uma faixa estreita só com ícones e medidores (alto-falante + 4 barras de ruído, relógio + 6 segmentos e o dado, que rola o encontro ao ser clicado e mostra o último resultado num selo). As barras continuam clicáveis e os detalhes aparecem nas dicas ao passar o mouse. Cada usuário escolhe sua versão.

O painel é arrastável pelo topo e cada usuário pode fechá-lo; a posição fica salva por cliente.

Configurações: *Jogadores alteram ruído e tempo* (desligado: só o mestre altera) e *Ruído volta para padrão após a rolagem*.

API: `game.modules.get("t20-exploracao-masmorras").api` (`abrir`, `fechar`, `mostrarParaTodos`, `ocultarParaTodos`, `rolarEncontro`, `estado`).

## Instalação

Copie (ou crie um link simbólico de) esta pasta em `Data/modules/t20-exploracao-masmorras` e ative o módulo num mundo Tormenta20.

## Testes

```sh
node testes/regras.test.mjs
```
