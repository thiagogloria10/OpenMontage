import React from "react";
import { Composition, registerRoot } from "remotion";
import { Corte } from "./Corte";
import b1 from "./dados/b1.json";
import b10 from "./dados/b10.json";
import b11 from "./dados/b11.json";
import b12 from "./dados/b12.json";
import b13 from "./dados/b13.json";
import b14 from "./dados/b14.json";
import b2 from "./dados/b2.json";
import b3 from "./dados/b3.json";
import b4 from "./dados/b4.json";
import b6 from "./dados/b6.json";
import b7 from "./dados/b7.json";
import b8 from "./dados/b8.json";
import b9 from "./dados/b9.json";
import c1 from "./dados/c1.json";
import c2 from "./dados/c2.json";
import c4 from "./dados/c4.json";
import c5 from "./dados/c5.json";
import c6 from "./dados/c6.json";
import c7 from "./dados/c7.json";
import g1 from "./dados/g1.json";
import g5 from "./dados/g5.json";
import g7 from "./dados/g7.json";
import g8 from "./dados/g8.json";
import g9 from "./dados/g9.json";
import t1 from "./dados/t1.json";
import t3 from "./dados/t3.json";
import t5 from "./dados/t5.json";

const Root: React.FC = () => (
  <>
    <Composition id="b1" component={Corte} durationInFrames={Math.ceil((b1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b1 as any, base: "b1_base.mp4", l1: "O TALENTO DEPENDE DO HUMOR.", l2: "A DISCIPLINA, NÃO.", chave: ["talentoso", "divertindo", "gosto", "entendo", "garantia", "frustração", "sentimento", "sonho", "razão", "triste", "puto", "fazer"], tam: 71, legY: 1240, sigY: 1580 }} />
    <Composition id="b10" component={Corte} durationInFrames={Math.ceil((b10 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b10 as any, base: "b10_base.mp4", l1: "VENCER É A MAIOR PROVA DE AMOR", l2: "PRA QUEM DEPENDE DE VOCÊ.", chave: ["egoísmo", "amor", "vencer", "cuidar", "bem", "mente", "estudar", "estrutura", "afogando", "barco", "nadando", "salva", "salvar", "digna", "basta"], tam: 65, legY: 1240, sigY: 1580 }} />
    <Composition id="b11" component={Corte} durationInFrames={Math.ceil((b11 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b11 as any, base: "b11_base.mp4", l1: "A SUA CONDIÇÃO", l2: "NÃO TE DEFINE.", chave: ["amanhã", "pressiona", "elogiar", "mudar", "condição", "define", "momento", "prioridades", "reverter", "planejar", "diligência", "problema", "frente", "resolve"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b12" component={Corte} durationInFrames={Math.ceil((b12 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b12 as any, base: "b12_base.mp4", l1: "SE VOCÊ SE RENDER, ELES GANHAM.", l2: "SÓ SIGA EM FRENTE.", chave: ["frente", "difícil", "render", "certo", "apostaram", "cavalo", "maluco", "sigo"], tam: 64, legY: 1240, sigY: 1580 }} />
    <Composition id="b13" component={Corte} durationInFrames={Math.ceil((b13 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b13 as any, base: "b13_base.mp4", l1: "NÃO PRECISA SER O MELHOR.", l2: "PRECISA DAR O SEU MELHOR.", chave: ["melhor", "ego", "tatame", "esforçou", "controle", "oportunidade", "chances"], tam: 79, legY: 1240, sigY: 1580 }} />
    <Composition id="b14" component={Corte} durationInFrames={Math.ceil((b14 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b14 as any, base: "b14_base.mp4", l1: "NÃO TROQUE O SEU SONHO", l2: "POR ACEITAÇÃO.", chave: ["índio", "ouro", "espelho", "pior", "desejo", "sonhos", "aceito", "sonho", "aceitação", "carência", "conforto", "pequenas", "restaurante", "vivo", "escolhe", "orgulho", "define", "escolhas", "assinatura", "obra"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b2" component={Corte} durationInFrames={Math.ceil((b2 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b2 as any, base: "b2_base.mp4", l1: "NÃO É SOBRE ESTAR FELIZ.", l2: "É SOBRE FAZER O QUE DEVE.", chave: ["triste", "puto", "fazer", "difícil", "16", "casa", "lixão", "feliz", "devo", "razão", "parar", "insônia", "trabalhar", "desvantagem"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b3" component={Corte} durationInFrames={Math.ceil((b3 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b3 as any, base: "b3_base.mp4", l1: "NO LONGO PRAZO, QUEM", l2: "NÃO DESISTE ALCANÇA TODOS.", chave: ["longo", "prazo", "desiste", "alcançar", "difícil", "igual", "atrás", "justo", "deserto", "selva", "cartas", "realidade", "10", "preço", "vencer", "pagar"], tam: 74, legY: 1240, sigY: 1580 }} />
    <Composition id="b4" component={Corte} durationInFrames={Math.ceil((b4 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b4 as any, base: "b4_base.mp4", l1: "SÓ VOCÊ ENTENDE", l2: "O SEU SONHO.", chave: ["elogio", "apoio", "vencer", "sonho", "antinatural", "suportar", "ninguém"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b6" component={Corte} durationInFrames={Math.ceil((b6 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b6 as any, base: "b6_base.mp4", l1: "A VONTADE ERA RUIM.", l2: "A RAZÃO ME MANTEVE.", chave: ["desistia", "todo", "dia", "mente", "próxima", "último", "provar", "vontade", "razão", "manteve", "disciplina", "deve"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b7" component={Corte} durationInFrames={Math.ceil((b7 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b7 as any, base: "b7_base.mp4", l1: "NÃO É O CORPO QUE DESISTE.", l2: "É A MENTE.", chave: ["físico", "mente", "cabeça", "quebrava", "pressão", "claro", "quer", "sair", "chorar", "embora", "controlar", "vencer"], tam: 78, legY: 1240, sigY: 1580 }} />
    <Composition id="b8" component={Corte} durationInFrames={Math.ceil((b8 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b8 as any, base: "b8_base.mp4", l1: "NINGUÉM VAI VIR TE AVISAR", l2: "QUAL É O SEU CAMINHO.", chave: ["fada", "madrinha", "destino", "vir", "caminho", "certo", "desafiem", "crescer", "ensinar", "mental", "pressão", "ego", "transfere", "faça", "perfeito", "existe"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="b9" component={Corte} durationInFrames={Math.ceil((b9 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: b9 as any, base: "b9_base.mp4", l1: "NINGUÉM VAI DECIDIR", l2: "A SUA VIDA POR VOCÊ.", chave: ["decide", "banca", "comprometidas", "decidir", "responsabilidade", "culpa", "obrigou", "vida", "adulto"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="c1" component={Corte} durationInFrames={Math.ceil((c1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c1 as any, base: "c1_base.mp4", l1: "TODO MUNDO É", l2: "DISCIPLINADO.", chave: ["disciplinado", "disciplina", "escolha", "netflix", "nada", "fumante", "cigarro", "madrugada", "resultado", "câncer", "parabéns", "conforto", "desconforto", "difícil"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c2" component={Corte} durationInFrames={Math.ceil((c2 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c2 as any, base: "c2_base.mp4", l1: "MEDO NÃO É", l2: "COVARDIA.", chave: ["covardia", "medo", "qualidade", "levantar", "cedo", "coragem", "avançar", "acomodado", "medroso", "preparar", "cercar", "precaver", "planejar", "agir", "covarde", "médio", "fraco", "forte", "nunca", "grande", "acabou"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c4" component={Corte} durationInFrames={Math.ceil((c4 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c4 as any, base: "c4_base.mp4", l1: "SEU TEMPO É O SEU", l2: "MAIOR PATRIMÔNIO.", chave: ["tempo", "patrimônio", "controlo", "alimentação", "treinamento", "sono", "dinheiro", "entretenimento", "prioridade", "dormir", "balada", "prioridades"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c5" component={Corte} durationInFrames={Math.ceil((c5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c5 as any, base: "c5_base.mp4", l1: "ALÉM DE RECLAMAR,", l2: "O QUE VOCÊ FAZ?", chave: ["tempo", "jogo", "m***a", "curso", "mentiroso", "youtube", "tudo", "língua", "jingle", "carnaval", "ruim", "motivação", "muda"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c6" component={Corte} durationInFrames={Math.ceil((c6 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c6 as any, base: "c6_base.mp4", l1: "RESULTADO ANORMAL EXIGE", l2: "ATITUDE ANORMAL.", chave: ["anormal", "anormais", "atitudes", "cedo", "trabalhar", "obcecada", "obcecado", "inferior", "sítio", "viajando", "transformar", "netflix", "reunião", "encerrar", "fácil"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c7" component={Corte} durationInFrames={Math.ceil((c7 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c7 as any, base: "c7_base.mp4", l1: "QUANDO VOCÊ TEM PROPÓSITO,", l2: "NINGUÉM TE SEGURA.", chave: ["propósito", "ninguém", "segura", "segredo", "grandioso", "olhos", "rotina", "disciplina", "diária", "médico", "medicina", "35", "anos", "felicidade", "realização", "atingido"], tam: 73, legY: 1150, sigY: 1400 }} />
    <Composition id="g1" component={Corte} durationInFrames={Math.ceil((g1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: g1 as any, base: "g1_base.mp4", l1: "NÃO RECLAME, NÃO SE EXPLIQUE.", l2: "SÓ APAREÇA E DÊ O SEU MELHOR.", chave: ["reclame", "explique", "apareça", "melhor", "melhor.", "suficiente.", "paz."], tam: 68, legY: 1240, sigY: 1580 }} />
    <Composition id="g5" component={Corte} durationInFrames={Math.ceil((g5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: g5 as any, base: "g5_base.mp4", l1: "COMECE PELO QUE", l2: "SÓ DEPENDE DE VOCÊ.", chave: ["desistência.", "física.", "agora.", "executar.", "focar."], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="g7" component={Corte} durationInFrames={Math.ceil((g7 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: g7 as any, base: "g7_base.mp4", l1: "A GUERRA É CONTRA O ONTEM,", l2: "NÃO CONTRA O OUTRO.", chave: ["ontem", "ontem.", "outro.", "sonhos", "câmera", "lenta", "frente.", "felicidade."], tam: 75, legY: 1240, sigY: 1580 }} />
    <Composition id="g8" component={Corte} durationInFrames={Math.ceil((g8 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: g8 as any, base: "g8_base.mp4", l1: "DISCIPLINA NÃO É ALEGRIA.", l2: "É COLHEITA.", chave: ["disciplina.", "disciplina", "resultado.", "certinho", "alegria", "fruto."], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="g9" component={Corte} durationInFrames={Math.ceil((g9 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: g9 as any, base: "g9_base.mp4", l1: "O SEGREDO NÃO É NÃO ERRAR.", l2: "É CONSERTAR RÁPIDO.", chave: ["perfeita.", "conserto.", "erra", "conserta.", "consertar."], tam: 76, legY: 1240, sigY: 1580 }} />
    <Composition id="t1" component={Corte} durationInFrames={Math.ceil((t1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t1 as any, base: "t1_base.mp4", l1: "O VENCEDOR É UM", l2: "PERDEDOR INSISTENTE.", chave: ["vencedor", "perdedor", "insistente", "cair", "milhão", "levantar", "insistir", "preço", "cabeçada", "errar", "disposto", "zero", "sólida", "errou", "quebrou", "sofreu", "consistente"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="t3" component={Corte} durationInFrames={Math.ceil((t3 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t3 as any, base: "t3_base.mp4", l1: "EU NÃO ACHO.", l2: "EU TENHO CERTEZA.", chave: ["certeza", "capaz", "autossabotagem", "consigo", "bom", "sorte", "volta", "sabendo", "ovo", "chefe", "cozinha", "línguas", "ciente", "novo", "cabeça", "erguida", "tranquilamente"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="t5" component={Corte} durationInFrames={Math.ceil((t5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t5 as any, base: "t5_base.mp4", l1: "CHEGAR ACIMA DA MÉDIA", l2: "É SOLITÁRIO.", chave: ["sucesso", "acima", "média", "solitário", "egoísta", "velocidade", "intensidade", "decisão", "filho", "família", "100%", "claro", "caminho", "construir", "beneficiar"], tam: 80, legY: 1240, sigY: 1580 }} />
  </>
);
registerRoot(Root);
