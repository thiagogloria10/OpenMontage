import React from "react";
import { Composition, registerRoot } from "remotion";
import { Corte } from "./Corte";
import t1 from "./dados/t1.json";
import t2 from "./dados/t2.json";
import t3 from "./dados/t3.json";
import t4 from "./dados/t4.json";

const Root: React.FC = () => (
  <>
    <Composition id="t1" component={Corte} durationInFrames={Math.ceil((t1 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t1 as any, base: "t1_base.mp4", l1: "A DISCIPLINA MAIS DIFÍCIL", l2: "É A DE NÃO FAZER.", chave: ["disciplina", "difícil", "fazer", "overtraining", "nada", "amanhã", "desenvolva", "agora", "ali", "ócio", "ociosidade", "descansar"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="t2" component={Corte} durationInFrames={Math.ceil((t2 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t2 as any, base: "t2_base.mp4", l1: "QUEM DIZ SIM PRA TUDO", l2: "FAZ TUDO MAL FEITO.", chave: ["não", "sim", "tudo", "mal", "feito", "amigo", "ninguém", "poder", "peso", "frustrar", "negócio", "força", "negócios"], tam: 80, legY: 1240, sigY: 1580 }} />
    <Composition id="t3" component={Corte} durationInFrames={Math.ceil((t3 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t3 as any, base: "t3_base.mp4", l1: "NÃO TINHA PROPÓSITO BONITO.", l2: "SÓ NÃO QUERIA SER POBRE.", chave: ["pobre", "propósito", "disney", "purpurina", "resiliência", "gente", "vida", "mãe", "perrengue", "parar"], tam: 73, legY: 1240, sigY: 1580 }} />
    <Composition id="t4" component={Corte} durationInFrames={Math.ceil((t4 as any).total * 30)} fps={30} width={1080} height={1920} defaultProps={{ dados: t4 as any, base: "t4_base.mp4", l1: "ANTES DE TER,", l2: "EU JÁ VISITAVA A CASA.", chave: ["ferrari", "deus", "fiesta", "roxo", "lasanha", "casa", "piscina", "acontecer", "muro", "vezes"], tam: 80, legY: 1240, sigY: 1580 }} />
  </>
);
registerRoot(Root);
