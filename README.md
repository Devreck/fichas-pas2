# Fichas de revisão PAS 2 · Ideia Física

Site estático com as 38 fichas de revisão da 2ª etapa do PAS/UnB (1.710 itens). O estudante escolhe a ficha e o modo de correção:
- gabarito comentado ao final;
- gabarito comentado em cada resposta.

No fim, vê o escore bruto ("X obtido em Y possível"). A pontuação é a mesma da calculadora do PAS:
- tipo A: +1 ou −1;
- tipo B: 2 ou 0;
- tipo C: 2 ou −0,667;
- tipo D: 0 a 3, autoavaliado pela rubrica.

As marcações ficam no `localStorage` do navegador.

Os dados (`data/`, `img/`) são gerados a partir dos módulos da fábrica `lista-estilo-pas`:

```bash
cd "- Ferramentas/lista-estilo-pas"
python3 scripts/build_pas_site.py --out "<esta pasta>" conteudos/pas2[a-z]*.py
```
