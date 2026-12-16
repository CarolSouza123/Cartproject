# Cartão interativo de música

Site estático para GitHub Pages com cartão interativo de presente musical.

## Endereços

- Página inicial: `/`
- Painel de criação: `/painel/`
- Cartão da pessoa: `/c/CODIGO/`, com código de 4 números e 2 letras em qualquer ordem
- Exemplo de teste: `/c/8A42K7/`

## Como criar um cartão

1. Abra `/painel/`.
2. Preencha pessoa, casal, família ou grupo, nomes, ocasião, dedicatória, título, letra e MP3.
3. Confira a prévia e o link final.
4. Baixe o pacote pronto.
5. Descompacte na raiz deste repositório e suba os arquivos.

O pacote contém:

- `cards/CODIGO.json`, com os dados e a letra
- `c/CODIGO/index.html`, com a página pública do cartão
- `audios/CODIGO.mp3`, quando houver arquivo de música

Sem MP3, o cartão usa uma melodia de caixinha de música gerada no navegador, útil para teste.

## Limitações

- GitHub Pages é estático. O painel não salva direto no repositório e não tem senha.
- Não divulgue o endereço do painel.
- Quem tiver o link de um cartão consegue abrir aquele presente.
- Depois de subir os arquivos, o GitHub Pages pode levar alguns minutos para atualizar.
- A letra acende por tempo proporcional ao tamanho da música, uma frase por linha. Não é sincronia palavra por palavra.
