import React from "react";
import { Composition, registerRoot } from "remotion";
import { Corte } from "./Corte";
import c1 from "./dados/c1.json";
import c2 from "./dados/c2.json";
import c4 from "./dados/c4.json";
import c5 from "./dados/c5.json";
import c6 from "./dados/c6.json";
import c7 from "./dados/c7.json";

const Root: React.FC = () => (
  <>
    <Composition id="c1" component={Corte} durationInFrames={Math.ceil((c1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c1 as any, base: "c1_base.mp4", l1: "TODO MUNDO É", l2: "DISCIPLINADO.", chave: ["disciplinado", "disciplina", "escolha", "netflix", "nada", "fumante", "cigarro", "madrugada", "resultado", "câncer", "parabéns", "conforto", "desconforto", "difícil"] }} />
    <Composition id="c2" component={Corte} durationInFrames={Math.ceil((c2 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c2 as any, base: "c2_base.mp4", l1: "MEDO NÃO É", l2: "COVARDIA.", chave: ["covardia", "medo", "qualidade", "levantar", "cedo", "coragem", "avançar", "acomodado", "medroso", "preparar", "cercar", "precaver", "planejar", "agir", "covarde", "médio", "fraco", "forte", "nunca", "grande", "acabou"] }} />
    <Composition id="c4" component={Corte} durationInFrames={Math.ceil((c4 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c4 as any, base: "c4_base.mp4", l1: "SEU TEMPO É O SEU", l2: "MAIOR PATRIMÔNIO.", chave: ["tempo", "patrimônio", "controladas", "controlo", "alimentação", "treinamento", "sono", "dinheiro", "afeto", "entretenimento", "descanso", "prioridade", "dormir", "balada", "prioridades"] }} />
    <Composition id="c5" component={Corte} durationInFrames={Math.ceil((c5 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c5 as any, base: "c5_base.mp4", l1: "ALÉM DE RECLAMAR,", l2: "O QUE VOCÊ FAZ?", chave: ["tempo", "jogo", "reclamar", "merda", "valorização", "curso", "mentiroso", "youtube", "tudo", "língua", "investir", "profissão", "celular", "presta", "jingle", "carnaval", "ruim", "motivação", "muda"] }} />
    <Composition id="c6" component={Corte} durationInFrames={Math.ceil((c6 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c6 as any, base: "c6_base.mp4", l1: "RESULTADO ANORMAL EXIGE", l2: "ATITUDE ANORMAL.", chave: ["anormal", "anormais", "atitudes", "cedo", "trabalhar", "propósito", "obcecada", "obcecado", "inferior", "desconforto", "sítio", "viajando", "transformar", "netflix", "reunião", "encerrar", "fácil"] }} />
    <Composition id="c7" component={Corte} durationInFrames={Math.ceil((c7 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: c7 as any, base: "c7_base.mp4", l1: "QUANDO VOCÊ TEM PROPÓSITO,", l2: "NINGUÉM TE SEGURA.", chave: ["propósito", "ninguém", "segura", "segredo", "grandioso", "olhos", "ansiedade", "depressão", "tristeza", "menores", "acorda", "chegar", "rotina", "disciplina", "diária", "médico", "medicina", "35", "anos", "realização", "atingido"] }} />
  </>
);
registerRoot(Root);
