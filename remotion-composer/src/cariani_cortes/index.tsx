import React from "react";
import { Composition, registerRoot } from "remotion";
import { Corte } from "./Corte";
import c1 from "./dados/c1.json";
import c2 from "./dados/c2.json";
import c4 from "./dados/c4.json";
import c5 from "./dados/c5.json";
import c6 from "./dados/c6.json";
import c7 from "./dados/c7.json";
import t1 from "./dados/t1.json";
import t3 from "./dados/t3.json";
import t5 from "./dados/t5.json";

const Root: React.FC = () => (
  <>
    <Composition id="c1" component={Corte} durationInFrames={Math.ceil((c1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c1 as any, base: "c1_base.mp4", l1: "TODO MUNDO É", l2: "DISCIPLINADO.", chave: ["disciplinado", "disciplina", "escolha", "netflix", "nada", "fumante", "cigarro", "madrugada", "resultado", "câncer", "parabéns", "conforto", "desconforto", "difícil"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c2" component={Corte} durationInFrames={Math.ceil((c2 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c2 as any, base: "c2_base.mp4", l1: "MEDO NÃO É", l2: "COVARDIA.", chave: ["covardia", "medo", "qualidade", "levantar", "cedo", "coragem", "avançar", "acomodado", "medroso", "preparar", "cercar", "precaver", "planejar", "agir", "covarde", "médio", "fraco", "forte", "nunca", "grande", "acabou"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c4" component={Corte} durationInFrames={Math.ceil((c4 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c4 as any, base: "c4_base.mp4", l1: "SEU TEMPO É O SEU", l2: "MAIOR PATRIMÔNIO.", chave: ["tempo", "patrimônio", "controlo", "alimentação", "treinamento", "sono", "dinheiro", "entretenimento", "prioridade", "dormir", "balada", "prioridades"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c5" component={Corte} durationInFrames={Math.ceil((c5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c5 as any, base: "c5_base.mp4", l1: "ALÉM DE RECLAMAR,", l2: "O QUE VOCÊ FAZ?", chave: ["tempo", "jogo", "m***a", "curso", "mentiroso", "youtube", "tudo", "língua", "jingle", "carnaval", "ruim", "motivação", "muda"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c6" component={Corte} durationInFrames={Math.ceil((c6 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c6 as any, base: "c6_base.mp4", l1: "RESULTADO ANORMAL EXIGE", l2: "ATITUDE ANORMAL.", chave: ["anormal", "anormais", "atitudes", "cedo", "trabalhar", "obcecada", "obcecado", "inferior", "sítio", "viajando", "transformar", "netflix", "reunião", "encerrar", "fácil"], tam: 80, legY: 1150, sigY: 1400 }} />
    <Composition id="c7" component={Corte} durationInFrames={Math.ceil((c7 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c7 as any, base: "c7_base.mp4", l1: "QUANDO VOCÊ TEM PROPÓSITO,", l2: "NINGUÉM TE SEGURA.", chave: ["propósito", "ninguém", "segura", "segredo", "grandioso", "olhos", "rotina", "disciplina", "diária", "médico", "medicina", "35", "anos", "felicidade", "realização", "atingido"], tam: 73, legY: 1150, sigY: 1400 }} />
    <Composition id="t1" component={Corte} durationInFrames={Math.ceil((t1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t1 as any, base: "t1_base.mp4", l1: "O VENCEDOR É UM", l2: "PERDEDOR INSISTENTE.", chave: ["vencedor", "perdedor", "insistente", "cair", "milhão", "levantar", "insistir", "preço", "cabeçada", "errar", "disposto", "zero", "sólida", "errou", "quebrou", "sofreu", "consistente"], tam: 80, legY: 1400, sigY: 1580 }} />
    <Composition id="t3" component={Corte} durationInFrames={Math.ceil((t3 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t3 as any, base: "t3_base.mp4", l1: "EU NÃO ACHO.", l2: "EU TENHO CERTEZA.", chave: ["certeza", "capaz", "autossabotagem", "consigo", "bom", "sorte", "volta", "sabendo", "ovo", "chefe", "cozinha", "línguas", "ciente", "novo", "cabeça", "erguida", "tranquilamente"], tam: 80, legY: 1400, sigY: 1580 }} />
    <Composition id="t5" component={Corte} durationInFrames={Math.ceil((t5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t5 as any, base: "t5_base.mp4", l1: "CHEGAR ACIMA DA MÉDIA", l2: "É SOLITÁRIO.", chave: ["sucesso", "acima", "média", "solitário", "egoísta", "velocidade", "intensidade", "decisão", "filho", "família", "100%", "claro", "caminho", "construir", "beneficiar", "arrependo", "tempo"], tam: 80, legY: 1400, sigY: 1580 }} />
  </>
);
registerRoot(Root);
