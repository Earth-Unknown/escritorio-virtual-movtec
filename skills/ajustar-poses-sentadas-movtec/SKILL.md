---
name: ajustar-poses-sentadas-movtec
description: Ajustar sprites, direção, animação e encaixe de todos os personagens sentados do Escritório Virtual Movtec. Usar para avatares tortos, pernas cortadas, quadril flutuando, encosto sobre o rosto ou poses diferentes entre jogadores.
---

# Ajustar poses sentadas no Movtec

## Identificar o que precisa mudar

Enumerar os presets atuais em `src/office/avatarModels.ts` e incluir os dois corpos personalizáveis. Seguir cada modelo de `paintCharacter` até o desenho final em `pixelSprites.ts` ou `sdrSprites.ts`. Incluir Vitória, Brenno, Lorraine e eventuais modelos com renderizador próprio. Conferir a direção real da mobília em `world.ts` e a composição da cena em `pixelScene.ts`.

Comparar o mesmo personagem na mesma cadeira nas quatro direções. Se apenas um modelo ficar torto, revisar sua arte e a origem do quadro. Se vários modelos flutuarem na mesma cadeira, ajustar o ponto de apoio do móvel. Se a pose isolada estiver correta e desaparecer atrás da mesa, revisar a ordem de desenho.

## Desenhar quatro vistas

Usar o sprite em pé do próprio personagem para preservar rosto, cabelo, tom de pele, roupas, acessórios e tamanho da cabeça. Manter a densidade de pixels de Vitória e Brenno e a escala do personagem no mapa. Usar o perfil sentado do João em `src/assets/pixel/team-6-seat-hd.png` como referência para a dobra das pernas. Separar a mobília da arte do corpo.

| Direção do assento | Desenho e contato |
| --- | --- |
| Frente, down | Centralizar o quadril no assento. Mostrar as coxas em perspectiva, joelhos distintos, canelas e os dois calçados apoiados. |
| Costas, up | Desenhar nuca, costas da roupa e quadril apoiado. Sobrepor o encosto somente na altura física dele. Conferir calcanhares quando visíveis. |
| Direita, right | Desenhar coxas avançando para a direita, joelhos dobrados e canelas descendo até o piso. Apoiar as mãos sobre as coxas ou braços da cadeira. |
| Esquerda, left | Inverter a direção do corpo e dos joelhos. Espelhar a arte apenas quando cabelo, acessórios, emblemas e estampas permitirem. |

Desenhar a dobra no quadril e nos joelhos. Conservar o comprimento aparente do tronco e das canelas. Substituir montagens em que a camiseta termina abruptamente, as pernas parecem comprimidas ou os pés ficam separados do corpo. Exportar cada pose com transparência, margens que comportem joelhos e calçados e uma âncora de quadril comum em coordenadas lógicas, convertida para a resolução do atlas.

## Integrar e conferir no jogo

Selecionar o quadro pela combinação de modelo, pose e direção do assento. Vincular cabelo, óculos e camadas de roupa aos marcos do quadro sentado. Durante a transição, deslocar o corpo inteiro até o ponto de apoio. Manter o assento atrás do quadril e desenhar à frente apenas as partes da mobília que realmente o encobrem. Usar a mesma pose para o jogador local e os demais participantes.

Montar uma grade com uma linha por personagem e quatro colunas de direção, no mesmo zoom e com uma cadeira de referência. Revisar cada célula e conferir no mapa a cadeira da Daily, uma cadeira da copa e o sofá. Testar sentar, permanecer, levantar e voltar a andar. Conferir escala, apoio, recorte, acessórios e ordem de desenho junto à mesa. Executar o build e os testes de assentos existentes. Ao entregar, distinguir as vistas conferidas visualmente dos testes de lógica e identificar qualquer combinação pendente.
